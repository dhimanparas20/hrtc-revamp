import vitals from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [...vitals, ...ts, { ignores: [".next/**", "next-env.d.ts", "tests/fixtures/**"] }];
export default config;
