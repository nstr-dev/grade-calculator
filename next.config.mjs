/** @type {import('next').NextConfig} */
import {withSerwist} from "@serwist/turbopack";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

export default withSerwist(
    withNextIntl({
        reactStrictMode: false,
        agentRules: false,
        experimental: {
            agentUpgrade: false,
        },
    })
);
