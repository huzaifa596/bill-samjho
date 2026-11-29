/**
 * Bill Samjho mark: a paper receipt with a torn zig-zag edge, and a lightning bolt cut out of it.
 * The bill *is* the electricity. Single colour (currentColor), so it works on ink, paper and as a favicon.
 */
export function LogoMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M7 2.5h17A2.5 2.5 0 0 1 26.5 5v23.5l-2.75-1.9-2.75 1.9-2.75-1.9L15.5 28.5l-2.75-1.9L10 28.5l-2.75-1.9L4.5 28.5V5A2.5 2.5 0 0 1 7 2.5zM18.6 6.5 10.4 17.2h4.6l-1.7 7.3 8.3-10.9h-4.7z"
      />
    </svg>
  );
}

/** Mark + wordmark. `urdu` adds the Urdu name underneath. */
export function Logo({ urdu = true, size = 30 }: { urdu?: boolean; size?: number }) {
  return (
    <span className="logo">
      <span className="logo-tile" style={{ width: size + 8, height: size + 8 }}>
        <LogoMark size={size} />
      </span>
      <span className="logo-words">
        <span className="logo-en">
          Bill <b>Samjho</b>
        </span>
        {urdu && <span className="logo-ur">بل سمجھو</span>}
      </span>
    </span>
  );
}
