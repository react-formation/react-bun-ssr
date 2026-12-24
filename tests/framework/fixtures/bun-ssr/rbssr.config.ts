export default {
  host: "127.0.0.1",
  port: 0,
  compression: process.env.BENCH_GZIP ? { paths: ["/", "/api/data"] } : undefined,
};
