import { AdaptiveRateQueue } from "./queue.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class OpenCloudGuardian {
  constructor({
    apiKey,
    universeId = null,
    baseUrl = "https://apis.roblox.com",
    maxRetries = 4,
    baseBackoffMs = 500,
    concurrency = 3,
    minIntervalMs = 100,
    fetchImpl = globalThis.fetch
  } = {}) {
    if (!apiKey) {
      throw new Error("OpenCloudGuardian requires an Open Cloud apiKey.");
    }
    this.apiKey = apiKey;
    this.universeId = universeId;
    this.baseUrl = baseUrl;
    this.maxRetries = maxRetries;
    this.baseBackoffMs = baseBackoffMs;
    this.fetchImpl = fetchImpl;
    this.queue = new AdaptiveRateQueue({ concurrency, minIntervalMs });
  }

  async request(path, { method = "GET", query = null, body = null } = {}) {
    return this.queue.enqueue(() => this._executeWithRetry(path, { method, query, body }));
  }

  async _executeWithRetry(path, { method, query, body }) {
    const url = new URL(path, this.baseUrl);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null) {
          url.searchParams.set(k, String(v));
        }
      }
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = {
        "x-api-key": this.apiKey,
        "Accept": "application/json"
      };
      const init = { method, headers };

      if (body !== null) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
      }

      const res = await this.fetchImpl(url.toString(), init);

      if (res.status === 429 || (res.status >= 500 && res.status <= 599)) {
        if (attempt === this.maxRetries) {
          const errText = await res.text();
          throw new Error(`OpenCloud request failed after ${this.maxRetries} retries (${res.status}): ${errText}`);
        }
        const retryAfterHeader = res.headers?.get?.("retry-after");
        const retryAfterMs = retryAfterHeader ? Number(retryAfterHeader) * 1000 : 0;
        const backoff = Math.max(retryAfterMs, this.baseBackoffMs * Math.pow(2, attempt));
        await sleep(backoff);
        continue;
      }

      const text = await res.text();
      let data = text;
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        // Keep plain text
      }

      if (!res.ok) {
        throw new Error(`OpenCloud HTTP ${res.status}: ${typeof data === "object" ? JSON.stringify(data) : data}`);
      }

      return data;
    }
  }

  async getGroupRoles(groupId) {
    return this.request(`/cloud/v2/groups/${encodeURIComponent(groupId)}/roles`, {
      method: "GET",
      query: { maxPageSize: 100 }
    });
  }

  async setGroupRank({ groupId, userId, roleId }) {
    const res = await this.request(`/cloud/v2/groups/${encodeURIComponent(groupId)}/memberships`, {
      method: "GET",
      query: { filter: `user == 'users/${userId}'`, maxPageSize: 1 }
    });
    const membership = res.groupMemberships?.[0];
    if (!membership) {
      throw new Error(`User ${userId} is not a member of group ${groupId}.`);
    }
    return this.request(`/cloud/v2/${membership.path}`, {
      method: "PATCH",
      body: { role: `groups/${groupId}/roles/${roleId}` }
    });
  }

  async banUser({ userId, displayReason, privateReason, durationSeconds = null, universeId = null }) {
    const uid = universeId || this.universeId;
    if (!uid) throw new Error("universeId is required for banUser.");
    const restriction = {
      active: true,
      displayReason: displayReason || "You have been banned from this experience.",
      privateReason: privateReason || "Issued via opencloud-guardian"
    };
    if (durationSeconds) {
      restriction.duration = `${Number(durationSeconds)}s`;
    }
    return this.request(`/cloud/v2/universes/${encodeURIComponent(uid)}/user-restrictions/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      query: { updateMask: "gameJoinRestriction" },
      body: { gameJoinRestriction: restriction }
    });
  }

  async unbanUser({ userId, universeId = null }) {
    const uid = universeId || this.universeId;
    if (!uid) throw new Error("universeId is required for unbanUser.");
    return this.request(`/cloud/v2/universes/${encodeURIComponent(uid)}/user-restrictions/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      query: { updateMask: "gameJoinRestriction" },
      body: {
        gameJoinRestriction: {
          active: false,
          displayReason: "Restriction lifted.",
          privateReason: "Unbanned via opencloud-guardian"
        }
      }
    });
  }

  async publishTopic({ topic, message, universeId = null }) {
    const uid = universeId || this.universeId;
    if (!uid) throw new Error("universeId is required for publishTopic.");
    return this.request(`/cloud/v2/universes/${encodeURIComponent(uid)}:publishMessage`, {
      method: "POST",
      body: {
        topic,
        message: typeof message === "string" ? message : JSON.stringify(message)
      }
    });
  }
}
