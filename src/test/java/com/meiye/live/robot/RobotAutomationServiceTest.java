package com.meiye.live.robot;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.meiye.live.room.*;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class RobotAutomationServiceTest {
    private final RobotAutomationStateRepository states = mock(RobotAutomationStateRepository.class);
    private final MessageRepository messages = mock(MessageRepository.class);
    private final RoomRepository rooms = mock(RoomRepository.class);
    private final ObjectMapper json = new ObjectMapper().findAndRegisterModules();
    private final List<ChatMessage> sent = new ArrayList<>();
    private Instant now = Instant.parse("2026-11-23T00:00:00Z");
    private RobotAutomationState saved;
    private RobotAutomationService service;
    private final Clock clock = new Clock() {
        public ZoneId getZone() { return ZoneOffset.UTC; }
        public Clock withZone(ZoneId zone) { return this; }
        public Instant instant() { return now; }
    };

    @BeforeEach void setup() {
        when(states.findForUpdate("global")).thenAnswer(invocation -> Optional.ofNullable(saved));
        when(states.findById("global")).thenAnswer(invocation -> Optional.ofNullable(saved));
        when(states.save(any())).thenAnswer(invocation -> { saved = invocation.getArgument(0); return saved; });
        when(messages.save(any())).thenAnswer(invocation -> { ChatMessage message = invocation.getArgument(0); sent.add(message); return message; });
        Room room = new Room(); room.setMode(RoomMode.REPLAY); room.setStatus(RoomStatus.LIVE);
        when(rooms.existsById(1L)).thenReturn(true);
        when(rooms.findById(1L)).thenReturn(Optional.of(room));
        service = restart();
    }

    private RobotAutomationService restart() { return new RobotAutomationService(states, messages, rooms, json, clock); }
    private void configure(boolean loop, int min, int max, String... lines) {
        var script = new RobotAutomationService.Script(); script.id = 201L; script.name = "技术互动"; script.lines = Arrays.asList(lines);
        service.saveScript(script);
        var template = service.state().templates.get(0); template.robotCount = 3; template.loop = loop;
        template.intervalMin = min; template.intervalMax = max; service.saveTemplate(template);
    }
    private void task() { service.createTask(new RobotAutomationService.TaskRequest(1L, 101L, null)); }

    @Test void randomizedRoundsUseEachUniqueQuestionOnceAndSurviveRestarts() {
        configure(true, 5, 17, "问题A", "问题A", "问题B", "问题C"); task();
        for (int round = 0; round < 3; round++) {
            for (int i = 0; i < 3; i++) {
                service = restart();
                assertThat(service.tick()).isEqualTo(1);
                var task = service.state().tasks.get(0);
                assertThat(Duration.between(now, task.nextAt).toSeconds()).isBetween(5L, 17L);
                now = now.plusSeconds(121);
            }
            assertThat(sent.subList(round * 3, round * 3 + 3).stream().map(ChatMessage::getContent).toList())
                .containsExactlyInAnyOrder("问题A", "问题B", "问题C");
        }
        for (int i = 1; i < sent.size(); i++) assertThat(sent.get(i).getContent()).isNotEqualTo(sent.get(i - 1).getContent());
        assertThat(service.state().tasks.get(0).sentCount).isEqualTo(9);
        assertThat(service.publicNames(sent.stream().map(ChatMessage::getAuthor).toList())).allSatisfy(name -> assertThat(name).doesNotStartWith("机器人"));
    }

    @Test void sameRoomTasksCannotRepeatTheSameQuestionDuringCooldown() {
        configure(true, 1, 1, "唯一问题"); task(); task();
        assertThat(service.tick()).isEqualTo(1);
        now = now.plusSeconds(1); assertThat(restart().tick()).isZero();
        now = now.plusSeconds(118); assertThat(restart().tick()).isZero();
        now = now.plusSeconds(1); assertThat(restart().tick()).isEqualTo(1);
        assertThat(sent).hasSize(2);
    }

    @Test void nonLoopTaskFinishesAndCommentsDisabledRoomSendsNothing() {
        configure(false, 1, 1, "问题A", "问题B"); task();
        Room room = rooms.findById(1L).orElseThrow(); room.setCommentsEnabled(false);
        assertThat(service.tick()).isZero();
        room.setCommentsEnabled(true);
        assertThat(service.tick()).isEqualTo(1); now = now.plusSeconds(2);
        assertThat(restart().tick()).isEqualTo(1); now = now.plusSeconds(121);
        assertThat(restart().tick()).isZero();
        assertThat(service.state().tasks.get(0).active).isFalse();
    }

    @Test void legacyStateWithNoRoundFieldsUpgradesAndChangedScriptStopsUsingOldQuestions() throws Exception {
        configure(true, 1, 1, "旧问题A", "旧问题B"); task();
        var node = (com.fasterxml.jackson.databind.node.ObjectNode) json.readTree(saved.getPayload());
        var task = (com.fasterxml.jackson.databind.node.ObjectNode) node.withArray("tasks").get(0);
        task.remove(List.of("roundSource", "remainingLines", "roundStarted", "lastLine")); node.remove("recentComments");
        saved.setPayload(json.writeValueAsString(node));
        assertThat(restart().tick()).isEqualTo(1);
        configure(true, 1, 1, "新问题A", "新问题B"); now = now.plusSeconds(2);
        assertThat(restart().tick()).isEqualTo(1);
        assertThat(sent.getLast().getContent()).startsWith("新问题");
    }
}
