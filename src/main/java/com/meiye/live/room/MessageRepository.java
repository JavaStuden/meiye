package com.meiye.live.room;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageRepository extends JpaRepository<ChatMessage, Long> {
    List<ChatMessage> findTop80ByRoomIdOrderByIdDesc(long roomId);
    Optional<ChatMessage> findTopByRoomIdOrderByIdDesc(long roomId);
    List<ChatMessage> findTop80ByRoomIdAndIdGreaterThanOrderByIdAsc(long roomId, long after);
    long deleteByRoomId(long roomId);
}
