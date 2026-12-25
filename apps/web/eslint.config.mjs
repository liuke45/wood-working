import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
export default [
  ...next,
  ...ts,
  {
    files: ["app/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            'JSXOpeningElement[name.type="JSXIdentifier"][name.name=/^(button|input|select|textarea|dialog|details)$/]',
          message: "请使用 app/ui 中的木序组件；缺少时基于 Base UI 封装。",
        },
      ],
    },
  },
  { ignores: ["public/**", "out/**", ".next/**", "next-env.d.ts"] },
];
