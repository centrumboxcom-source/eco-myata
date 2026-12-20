import nextVitals from "eslint-config-next/core-web-vitals";

const config = [
  ...nextVitals,
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/error-boundaries": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  {
    ignores: [
      ".next/**",
      ".next-dev/**",
      ".open-next/**",
      ".sites-runtime/**",
      ".wrangler/**",
      "dist/**",
      "out/**",
      "scripts/**",
    ],
  },
];

export default config;
