// Supply local fallback fonts for the offline E2E build.
module.exports = new Proxy(
  {},
  {
    get(_target, request) {
      const font = new URL(request).searchParams.get("family")?.split(":")[0];
      return `@font-face { font-family: "${font}"; src: local("Arial"); }`;
    },
  },
);
