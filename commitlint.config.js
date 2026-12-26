export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Links and Dependabot release notes do not fit in a fixed line length.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};
