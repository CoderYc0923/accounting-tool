/** 将 SSE token 块排队，按帧逐字渲染为打字机效果 */
export function createTypewriter(onUpdate: (text: string) => void) {
  let queue = '';
  let displayed = '';
  let rafId: number | null = null;

  function pump() {
    if (queue.length === 0) {
      rafId = null;
      return;
    }
    const step = queue.length > 40 ? 3 : queue.length > 10 ? 2 : 1;
    displayed += queue.slice(0, step);
    queue = queue.slice(step);
    onUpdate(displayed);
    rafId = requestAnimationFrame(pump);
  }

  function enqueue(text: string) {
    if (!text) return;
    queue += text;
    if (rafId === null) {
      rafId = requestAnimationFrame(pump);
    }
  }

  function flush(): Promise<void> {
    return new Promise((resolve) => {
      const wait = () => {
        if (queue.length === 0 && rafId === null) {
          resolve();
          return;
        }
        requestAnimationFrame(wait);
      };
      wait();
    });
  }

  function reset() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    queue = '';
    displayed = '';
  }

  return { enqueue, flush, reset };
}
