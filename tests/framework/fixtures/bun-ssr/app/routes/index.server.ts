import { defer, type Loader } from "react-bun-ssr/route";

export const loader: Loader = ({ request }) => {
  const wait = request.headers.has("x-hold-shell")
    ? fetch(process.env.BENCH_GATE!).then(response => response.text())
    : Bun.sleep(10).then(() => "resolved");
  return defer({ wait });
};
