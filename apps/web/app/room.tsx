export function Room() {
  return (
    <svg viewBox="0 0 800 680" role="img" aria-label="窗前的边几和亚麻沙发">
      <defs>
        <linearGradient id="wall">
          <stop stopColor="#cbbfae" />
          <stop offset="1" stopColor="#f8f5e8" />
        </linearGradient>
        <linearGradient id="linen" x2="0" y2="1">
          <stop stopColor="#faf6ea" />
          <stop offset="1" stopColor="#b7ad9e" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence baseFrequency=".55" numOctaves="3" />
        </filter>
        <filter id="soft">
          <feGaussianBlur stdDeviation="12" />
        </filter>
        <g id="board" fill="currentColor">
          <path d="M0 0h320l90-65H90Z" />
          <path d="M0 0h320l90-65H90Z" fill="white" opacity=".26" />
          <path d="M0 0h320l90-65v20l-90 65H0Z" />
          <path d="M0 0h320v20H0Z" fill="black" opacity=".12" />
        </g>
        <g id="leg" fill="currentColor">
          <path d="M0 0h30l-6 240H4Z" />
          <path d="M0 0h10v240H4Z" fill="black" opacity=".19" />
        </g>
      </defs>
      <rect width="800" height="680" fill="url(#wall)" />
      <path fill="#fffef8" d="M632 0H800V450H632Z" />
      <path
        fill="#e9e3d7"
        d="M656 0h18v450h-18zM723 0h9v450h-9zM780 0h18v450h-18z"
      />
      <path fill="#d1b493" d="M0 400L800 440V680H0Z" />
      <path fill="#ede4ce" d="M0 474L800 521V680H0Z" />
      <path
        fill="#fffde9"
        opacity=".58"
        filter="url(#soft)"
        d="M714 0L295 420 0 586V680H266L800 453V0M427 680L800 500V630L710 680"
      />
      <ellipse
        cx="323"
        cy="565"
        rx="322"
        ry="28"
        opacity=".19"
        filter="url(#soft)"
      />
      <g fill="url(#linen)">
        <rect x="-180" y="140" width="350" height="354" rx="55" />
        <rect x="-210" y="330" width="425" height="198" rx="42" />
        <rect x="45" y="257" width="168" height="272" rx="45" />
      </g>
      <g className="wood">
        <use href="#leg" x="345" y="261" />
        <use href="#leg" x="621" y="261" />
        <g className="shelf">
          <use href="#board" transform="translate(270 482) scale(.9 .8)" />
          <path fill="#68765c" d="M317 458l54-35h160l-57 35v15H317Z" />
          <path fill="#faf3e5" d="M317 458h157v11H317Z" />
          <path fill="#af684b" d="M326 442l58-35h126l-52 48H326Z" />
        </g>
        <use href="#leg" x="258" y="324" />
        <use href="#leg" x="540" y="324" />
        <use href="#board" x="240" y="320" />
      </g>
      <path
        d="M548 221Q542 128 440 88M546 207Q535 121 590 65"
        fill="none"
        stroke="#475037"
        strokeWidth="3"
      />
      <path
        fill="#687553"
        d="M493 123Q422 119 409 63Q464 68 493 123M551 124Q551 68 626 33Q619 82 551 124M545 168Q595 97 642 125Q618 153 545 168M524 148Q471 181 439 144Q477 122 524 148"
      />
      <path
        fill="url(#linen)"
        d="M532 184h29v28c55 43 24 72 10 72h-50q-38-36 11-72Z"
      />
      <circle
        cx="425"
        cy="276"
        r="14"
        fill="none"
        stroke="#76614a"
        strokeWidth="7"
      />
      <path fill="#685342" d="M367 258h57l-5 39q-22 9-48 0Z" />
      <ellipse
        cx="395"
        cy="258"
        rx="28"
        ry="7"
        fill="#423222"
        stroke="#ac8c6b"
        strokeWidth="3"
      />
      <rect width="800" height="680" filter="url(#grain)" opacity=".14" />
      <g
        className="measures"
        fill="#293a30"
        fontSize="22"
        stroke="#faf8ef"
        strokeWidth="6"
        paintOrder="stroke"
      >
        <path
          d="M259 594v18m306-18v18m-306-9h306M689 254h20m-20 249h20m-10-249v249M564 240l89-64m-96 57l14 14m75-78l14 14"
          fill="none"
          stroke="#354136"
          strokeWidth="1.6"
        />
        <text x="412" y="636" textAnchor="middle">
          宽 420 mm
        </text>
        <text transform="translate(731 379) rotate(-90)" textAnchor="middle">
          高 480 mm
        </text>
        <text transform="translate(606 193) rotate(-36)" textAnchor="middle">
          深 320 mm
        </text>
      </g>
    </svg>
  );
}
