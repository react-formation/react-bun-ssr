import { Suspense, use } from "react";
import { useLoaderData } from "react-bun-ssr/route";

function Result({ wait }: { wait: Promise<string> }) {
  return <p>{use(wait)}</p>;
}

export default function Page() {
  const { wait } = useLoaderData<{ wait: Promise<string> }>();
  return (
    <main>
      <h1>Benchmark shell</h1>
      <p>{"Streaming server rendered content. ".repeat(128)}</p>
      <Suspense fallback={<p>Loading</p>}>
        <Result wait={wait} />
      </Suspense>
    </main>
  );
}
