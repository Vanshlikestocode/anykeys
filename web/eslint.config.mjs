import next from "eslint-config-next/core-web-vitals"; import ts from "eslint-config-next/typescript";
// The React Compiler is not used, and the piano is a live object outside React, so its purity rules do not apply.
export default [...next, ...ts, { rules: { "react-hooks/refs": "off", "react-hooks/immutability": "off", "react-hooks/set-state-in-effect": "off" } }, { ignores: ["src/ui/reactbits/**", ".next/**", "tools/**", "next-env.d.ts"] }];
