export function Night() {
  return (
    <svg className="night" viewBox="0 0 230 150" fill="none" aria-hidden="true">
      <defs>
        <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.25" fill="#eee" />
        </pattern>
      </defs>
      <path d="M159 13a43 43 0 1 1-52 60q60 13 52-60" fill="url(#dots)" />
      <g fill="#faf9f5">
        <path d="M91 15q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11M204 61q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8M48 54q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7" />
        <circle cx="120" cy="45" r="2" />
        <circle cx="196" cy="22" r="2" />
        <circle cx="64" cy="34" r="1.6" />
      </g>
      <g
        stroke="#faf9f5"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="#191919"
      >
        <path d="M22 131H214M83 125C94 70 145 66 171 100Q188 122 199 101C205 89 217 98 210 111Q198 136 162 131H83Z" />
        <path d="M47 120L43 84Q43 79 48 82L66 95Q77 91 89 95L105 81Q110 78 110 84L107 115C107 138 47 135 47 120Z" />
        <path d="M56 111q6 7 12 0m17 0q6 7 12 0M50 118l-18-3m18 7-17 3m70-7 16-4m-16 8 17 2M120 130q-6-17 15-17h11M165 112q9 13 21 12" />
      </g>
      <circle cx="77" cy="117" r="3.3" fill="#ff4843" />
    </svg>
  );
}
const glyphs = [
  "0e11131519110e",
  "040c040404040e",
  "0e11010204081f",
  "1e01010e01011e",
  "02060a121f0202",
  "1f10101e01011e",
  "0e10101e11110e",
  "1f010204080808",
  "0e11110e11110e",
  "0e11110f01010e",
  "0000001f000000",
];
export function Timer({ ms }) {
  const minutes = Math.floor(ms / 60000);
  const digits =
    ms == null
      ? "--:--"
      : String(Math.floor(minutes / 60)).padStart(2, "0") +
        ":" +
        String(minutes % 60).padStart(2, "0");
  let x = 0,
    points = [];
  for (const digit of digits) {
    if (digit === ":") {
      for (const y of [2, 4])
        points.push(
          <circle
            key={"c" + y}
            cx={x + 6}
            cy={6 + y * 12}
            r="5"
            fill="#ff4540"
          />,
        );
      x += 28;
      continue;
    }
    const rows = glyphs[digit === "-" ? 10 : +digit].match(/../g);
    rows.forEach((v, y) => {
      for (let i = 0; i < 5; i++)
        if (parseInt(v, 16) & (16 >> i))
          points.push(
            <circle
              key={x + "-" + y + "-" + i}
              cx={x + 6 + i * 12}
              cy={6 + y * 12}
              r="5"
            />,
          );
    });
    x += 72;
  }
  return (
    <svg
      className="digits"
      viewBox={"0 0 " + (x - 12) + " 84"}
      fill="currentColor"
      role="img"
      aria-label={
        ms == null
          ? "Aucun biberon"
          : digits.replace(":", " heures ") + " minutes"
      }
    >
      {points}
    </svg>
  );
}
