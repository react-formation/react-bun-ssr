import { useState } from "react";
import { Link, useLoaderData } from "react-bun-ssr/route";

export default function LanguageFixture() {
  const { message } = useLoaderData<{ message: string }>();
  const [count, setCount] = useState(0);
  return (
    <section>
      <h1>{message}</h1>
      <button type="button" onClick={() => setCount(value => value + 1)}>Hydrated {count}</button>
      <nav aria-label="Document language fixtures">
        <Link to="/framework-test/language/fr">Français</Link>{" "}
        <Link to="/framework-test/language/en">English</Link>{" "}
        <Link to="/framework-test/language/default">Default language</Link>
      </nav>
    </section>
  );
}
