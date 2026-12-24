const DOCTYPE = new TextEncoder().encode("<!doctype html>");

export function prependDoctypeStream(stream: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  // Let the downstream encoder or socket control demand and propagate cancellation.
  return stream.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    start(controller) {
      controller.enqueue(DOCTYPE);
    },
  }));
}
