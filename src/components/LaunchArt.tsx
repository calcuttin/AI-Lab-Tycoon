// A small mission patch shared by the garage and the first launch report.
export default function LaunchArt() {
  return (
    <svg viewBox="0 0 300 110" className="launch-art" aria-hidden="true">
      <circle cx="155" cy="105" r="93" fill="#314a45" />
      <circle cx="155" cy="105" r="73" fill="#426255" />
      <circle cx="155" cy="105" r="52" fill="#698a61" />
      <path d="M0 110 90 81l21 7 40-18 21 13 36-8 92 30v5" fill="#203931"/>
      <g fill="#f7df99">
        <path d="m75 29 2 7 7 2-7 2-2 7-2-7-7-2 7-2zm141 15 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM121 8l1 5 5 1-5 1-1 5-1-5-5-1 5-1Z"/>
        <circle cx="262" cy="27" r="1.6"/><circle cx="31" cy="67" r="1.5"/>
        <circle cx="107" cy="61" r="1.6"/><circle cx="186" cy="72" r="2"/>
      </g>
      <g transform="translate(151 52) rotate(32)" className="launch-ship">
        <path fill="#fba761" d="M-9 21Q-10 45 0 68 10 45 9 21"/>
        <path fill="#fff0ac" d="M-5 21Q-5 41 0 52 6 37 5 21"/>
        <path fill="#f97e54" d="M-12-4Q-28 4-27 32L-8 18H8L27 32Q28 4 12-4Z"/>
        <path fill="#1a302d" d="M-13 16H13L10 27H-10Z"/>
        <path fill="#fcf6d8" d="M0-46Q-24-21-14 19H14Q24-21 0-46"/>
        <path fill="#c1d5bd" d="M0-46Q13-16 4 19H14Q24-21 0-46"/>
        <path fill="#ff855b" d="M0-46Q-7-39-11-28H11Q7-39 0-46"/>
        <circle cy="-6" r="10" fill="#274444"/><circle cy="-6" r="7" fill="#7ec4bf"/>
        <path d="m-5-6 5-5" stroke="white" strokeWidth="2" strokeLinecap="round"/>
      </g>
      <path d="M0 110v-9q31-13 47 0 16-16 35-3 10-15 24-9 24-4 34 16 12-11 26-3 13-16 33-4 24-24 48-2 28-12 53 3v11" fill="#98b88c"/>
      <path d="M0 110v-6q17-6 36 1 17-10 33-1 24-10 35 1 13-7 22 1 22-12 43 1 27-10 38-2 17-12 32-4 14-4 27 3 18-6 34 1v5" fill="#d8e8ab"/>
    </svg>
  );
}
