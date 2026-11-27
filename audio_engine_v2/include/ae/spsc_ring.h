#pragma once

#include <array>
#include <atomic>
#include <cstddef>

namespace ae {

// Single-producer / single-consumer lock-free ring buffer.
// Safe for one thread pushing and one different thread popping.
// Never allocates after construction.
template <typename T, std::size_t N>
class SpscRing {
  static_assert(N >= 2 && (N & (N - 1)) == 0, "N must be a power of two");

public:
  bool push(const T& value) {
    const std::size_t head = head_.load(std::memory_order_relaxed);
    const std::size_t tail = tail_.load(std::memory_order_acquire);
    if (head - tail >= N) {
      return false;  // full
    }
    buffer_[head & (N - 1)] = value;
    head_.store(head + 1, std::memory_order_release);
    return true;
  }

  bool pop(T& out) {
    const std::size_t tail = tail_.load(std::memory_order_relaxed);
    const std::size_t head = head_.load(std::memory_order_acquire);
    if (head == tail) {
      return false;  // empty
    }
    out = buffer_[tail & (N - 1)];
    tail_.store(tail + 1, std::memory_order_release);
    return true;
  }

private:
  std::array<T, N> buffer_{};
  alignas(64) std::atomic<std::size_t> head_{0};
  alignas(64) std::atomic<std::size_t> tail_{0};
};

}  // namespace ae
