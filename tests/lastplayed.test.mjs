import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert";
import request from "supertest";
import app from "../api/server.mjs";
import { clearLastPlayedCache } from "../api/routes/lastplayed.mjs";

const originalFetch = globalThis.fetch;

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const listensPayload = (trackMetadata) => ({
  payload: {
    count: 1,
    listens: [{ listened_at: 1796761558, track_metadata: trackMetadata }],
  },
});

const spotifyTrackMetadata = {
  artist_name: "Dawn Wall",
  track_name: "The Only One",
  release_name: "The Only One",
  additional_info: {
    origin_url: "https://open.spotify.com/track/2dkzjWoQcDI2llJqLiy4ZH",
    music_service: "spotify.com",
  },
};

const mockFetch = (handler) => {
  const requestedUrls = [];
  globalThis.fetch = async (url) => {
    requestedUrls.push(String(url));
    return handler(String(url));
  };
  return requestedUrls;
};

describe("GET /api/lastplayed", () => {
  beforeEach(() => {
    clearLastPlayedCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.LISTENBRAINZ_USERNAME;
  });

  it("returns the latest ListenBrainz listen with Spotify album art", async () => {
    const requestedUrls = mockFetch((url) => {
      if (url.startsWith("https://api.listenbrainz.org/")) {
        return jsonResponse(listensPayload(spotifyTrackMetadata));
      }
      if (url.startsWith("https://open.spotify.com/oembed")) {
        return jsonResponse({
          thumbnail_url: "https://image-cdn-ak.spotifycdn.com/image/album",
        });
      }
      throw new Error(`Unexpected URL ${url}`);
    });

    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 200);
    assert.deepStrictEqual(response.body, {
      artist: "Dawn Wall",
      trackName: "The Only One",
      album: "The Only One",
      url: "https://open.spotify.com/track/2dkzjWoQcDI2llJqLiy4ZH",
      albumArt: "https://image-cdn-ak.spotifycdn.com/image/album",
      albumArtLarge: "https://image-cdn-ak.spotifycdn.com/image/album",
    });
    assert.strictEqual(
      requestedUrls[0],
      "https://api.listenbrainz.org/1/user/indysonic/listens?count=1",
    );
  });

  it("uses LISTENBRAINZ_USERNAME when it is set", async () => {
    process.env.LISTENBRAINZ_USERNAME = "someone-else";
    const requestedUrls = mockFetch((url) => {
      if (url.startsWith("https://api.listenbrainz.org/")) {
        return jsonResponse(
          listensPayload({ artist_name: "Artist", track_name: "Track" }),
        );
      }
      throw new Error(`Unexpected URL ${url}`);
    });

    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 200);
    assert.strictEqual(
      requestedUrls[0],
      "https://api.listenbrainz.org/1/user/someone-else/listens?count=1",
    );
    assert.strictEqual(
      response.body.url,
      "https://listenbrainz.org/user/someone-else/",
    );
    assert.strictEqual(response.body.album, "Unknown Album");
    assert.strictEqual(response.body.albumArt, "");
  });

  it("prefers Cover Art Archive art when the listen has a MusicBrainz release", async () => {
    const requestedUrls = mockFetch((url) => {
      if (url.startsWith("https://api.listenbrainz.org/")) {
        return jsonResponse(
          listensPayload({
            ...spotifyTrackMetadata,
            mbid_mapping: { caa_release_mbid: "release-id" },
          }),
        );
      }
      throw new Error(`Unexpected URL ${url}`);
    });

    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 200);
    assert.strictEqual(
      response.body.albumArt,
      "https://coverartarchive.org/release/release-id/front-250",
    );
    assert.strictEqual(
      response.body.albumArtLarge,
      "https://coverartarchive.org/release/release-id/front-500",
    );
    assert.strictEqual(requestedUrls.length, 1);
  });

  it("still returns the track when the album art lookup fails", async () => {
    mockFetch((url) => {
      if (url.startsWith("https://api.listenbrainz.org/")) {
        return jsonResponse(listensPayload(spotifyTrackMetadata));
      }
      return jsonResponse({}, 503);
    });

    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.body.trackName, "The Only One");
    assert.strictEqual(response.body.albumArt, "");
  });

  it("caches the result between requests", async () => {
    const requestedUrls = mockFetch((url) => {
      if (url.startsWith("https://api.listenbrainz.org/")) {
        return jsonResponse(
          listensPayload({ artist_name: "Artist", track_name: "Track" }),
        );
      }
      throw new Error(`Unexpected URL ${url}`);
    });

    await request(app).get("/api/lastplayed");
    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 200);
    assert.strictEqual(requestedUrls.length, 1);
  });

  it("returns 500 with a descriptive error when ListenBrainz fails", async () => {
    mockFetch(() => jsonResponse({ error: "Cannot find user" }, 404));

    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 500);
    assert.match(
      response.body.error_description,
      /api\.listenbrainz\.org failed: 404/,
    );
  });

  it("tells browsers not to cache successful responses", async () => {
    mockFetch(() =>
      jsonResponse(
        listensPayload({ artist_name: "Artist", track_name: "Track" }),
      ),
    );

    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.headers["cache-control"], "no-store");
  });

  it("tells browsers not to cache error responses", async () => {
    mockFetch(() => jsonResponse({}, 503));

    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 500);
    assert.strictEqual(response.headers["cache-control"], "no-store");
  });

  it("returns 500 when there are no listens", async () => {
    mockFetch(() => jsonResponse({ payload: { count: 0, listens: [] } }));

    const response = await request(app).get("/api/lastplayed");

    assert.strictEqual(response.status, 500);
    assert.strictEqual(
      response.body.error_description,
      "No recent listens found on ListenBrainz",
    );
  });
});
