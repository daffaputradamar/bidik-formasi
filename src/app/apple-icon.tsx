import { ImageResponse } from "next/og"

export const size = { width: 180, height: 180 }
export const contentType = "image/png"

// The same mark as icon.svg, without rounded corners: iOS rounds home-screen icons itself.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b7a70",
        }}
      >
        <svg width="132" height="132" viewBox="0 0 64 64">
          <g fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round">
            <circle cx="32" cy="32" r="15" />
            <path d="M32 9v9M32 46v9M9 32h9M46 32h9" />
          </g>
          <circle cx="32" cy="32" r="5" fill="#fff" />
        </svg>
      </div>
    ),
    size,
  )
}
