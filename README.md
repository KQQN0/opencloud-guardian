# opencloud-guardian

[![CI](https://github.com/KQQN0/opencloud-guardian/actions/workflows/ci.yml/badge.svg)](https://github.com/KQQN0/opencloud-guardian/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)

A **cookie-free, rate-limit guarded Roblox Open Cloud v2 SDK** designed for Discord bots and backend services running on cloud VDS instances (Alibaba Cloud, Oracle Cloud, AWS, Hetzner).

Eliminates `.ROBLOSECURITY` IP invalidation issues by using official Open Cloud API keys wrapped in an adaptive concurrency queue with exponential `429 Too Many Requests` backoff.

---

## Installation

```bash
npm install opencloud-guardian
```

---

## Quick Start

```js
import { OpenCloudGuardian } from "opencloud-guardian";

const roblox = new OpenCloudGuardian({
  apiKey: process.env.ROBLOX_OPENCLOUD_API_KEY,
  universeId: "123456789"
});

// Update group rank safely through the rate-limit queue
await roblox.setGroupRank({
  groupId: "987654",
  userId: "11223344",
  roleId: "556677"
});

// Issue an Open Cloud ban
await roblox.banUser({
  userId: "11223344",
  durationSeconds: 86400,
  displayReason: "Rule violation",
  privateReason: "Moderator ID 42"
});
```

---

## License
MIT © [Kaan Yılmaz (KQQN0)](https://github.com/KQQN0)
