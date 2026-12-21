/** The line icons of the app: 16 px, in the colour of the text around them. */
const paths = {
  briefcase: "M5.6 5V3.4h4.8V5M2.4 5h11.2v7.8H2.4zM2.4 8.4h11.2",
  folder: "M2.4 4.2h3.8l1.4 1.6h6v6.8H2.4z",
  calendar: "M2.8 4h10.4v9.2H2.8zM2.8 6.8h10.4M5.4 2.6V5M10.6 2.6V5",
  search: "M7 11.4a4.4 4.4 0 100-8.8 4.4 4.4 0 000 8.8zM10.2 10.2l3.4 3.4",
  connect: "M6.6 9.4l2.8-2.8M7.4 4.8l1.4-1.4a2.6 2.6 0 013.8 3.8l-1.4 1.4M8.6 11.2l-1.4 1.4a2.6 2.6 0 01-3.8-3.8l1.4-1.4",
  chart: "M2.8 2.8v10.4h10.4M5.6 10.6V8M8.4 10.6V5.4M11.2 10.6V6.8",
  settings: "M8 5.6a2.4 2.4 0 100 4.8 2.4 2.4 0 000-4.8M8 1.8v1.8M8 12.4v1.8M1.8 8h1.8M12.4 8h1.8M3.6 3.6l1.3 1.3M11.1 11.1l1.3 1.3M3.6 12.4l1.3-1.3M11.1 4.9l1.3-1.3",
  plus: "M8 3.2v9.6M3.2 8h9.6",
  arrow: "M6.2 3.4L10.8 8l-4.6 4.6",
  back: "M9.8 3.4L5.2 8l4.6 4.6",
  close: "M4 4l8 8M12 4l-8 8",
  menu: "M2.6 4.4h10.8M2.6 8h10.8M2.6 11.6h10.8",
  file: "M4 2.4h5l3 3v8.2H4zM9 2.4v3h3",
  upload: "M8 10.4V2.8M5 5.6l3-3 3 3M3 10v3.2h10V10",
  check: "M3.2 8.4l3.2 3.2 6.4-7",
  pin: "M6 2.6h4L9.4 6.6l2 2v1H4.6v-1l2-2zM8 9.6v4",
  external: "M9 3h4v4M13 3L7.6 8.4M11.4 9.4v3.2H3.4V4.6h3.2",
  more: "M3.6 8v0M8 8v0M12.4 8v0",
  light: "M8 13.2A5.2 5.2 0 108 2.8a5.2 5.2 0 000 10.4zM8 2.8v10.4",
  play: "M5 3.4v9.2l7.4-4.6z",
  pencil: "M10.6 3.2l2.2 2.2L5.6 12.6l-2.8.6.6-2.8zM9.2 4.6l2.2 2.2",
  down: "M3.4 6.2L8 10.8l4.6-4.6",
  next: "M6.2 3.4L10.8 8l-4.6 4.6",
  x: "M4 4l8 8M12 4l-8 8",
};
export default function Icon({ name, size = 16, fill = false, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={name === "more" ? 2 : 1.3}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }} {...props}>
      <path d={paths[name] || paths.file} />
    </svg>
  );
}
