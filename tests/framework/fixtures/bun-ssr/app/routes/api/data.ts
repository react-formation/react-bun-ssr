export function GET() {
  return Response.json({ data: "example".repeat(1024) });
}
