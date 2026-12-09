import express from "express";

const router = express.Router();

const LISTENBRAINZ_API_URL = "https://api.listenbrainz.org/1";
const SPOTIFY_OEMBED_URL = "https://open.spotify.com/oembed";
const COVER_ART_ARCHIVE_URL = "https://coverartarchive.org/release";
const DEFAULT_USERNAME = "indysonic";
const CACHE_DURATION_MILLISECONDS = 60 * 1000;
const REQUEST_TIMEOUT_MILLISECONDS = 8000;

let cachedResponse = null;

export const clearLastPlayedCache = () => {
  cachedResponse = null;
};

const getUsername = () =>
  process.env.LISTENBRAINZ_USERNAME?.trim() || DEFAULT_USERNAME;

const fetchJson = async (url) => {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MILLISECONDS),
  });

  if (!response.ok) {
    throw new Error(
      `Request to ${new URL(url).hostname} failed: ${response.status} ${response.statusText}`,
    );
  }

  return response.json();
};

const getSpotifyTrackUrl = (additionalInfo = {}) => {
  const candidates = [additionalInfo.origin_url, additionalInfo.spotify_id];
  return (
    candidates.find(
      (candidate) =>
        typeof candidate === "string" &&
        candidate.startsWith("https://open.spotify.com/"),
    ) || ""
  );
};

export const getAlbumArt = async (trackMetadata) => {
  const coverArtReleaseId = trackMetadata.mbid_mapping?.caa_release_mbid;

  if (coverArtReleaseId) {
    return {
      albumArt: `${COVER_ART_ARCHIVE_URL}/${coverArtReleaseId}/front-250`,
      albumArtLarge: `${COVER_ART_ARCHIVE_URL}/${coverArtReleaseId}/front-500`,
    };
  }

  const spotifyTrackUrl = getSpotifyTrackUrl(trackMetadata.additional_info);

  if (spotifyTrackUrl) {
    try {
      const oembed = await fetchJson(
        `${SPOTIFY_OEMBED_URL}?url=${encodeURIComponent(spotifyTrackUrl)}`,
      );
      if (oembed?.thumbnail_url) {
        return {
          albumArt: oembed.thumbnail_url,
          albumArtLarge: oembed.thumbnail_url,
        };
      }
    } catch (error) {
      // Album art is optional, so the widget still shows the track without it.
      console.error("Spotify album art lookup failed:", error.message);
    }
  }

  return { albumArt: "", albumArtLarge: "" };
};

export const toLastTrack = (listen, username, albumArt) => {
  const trackMetadata = listen.track_metadata;

  return {
    artist: trackMetadata.artist_name || "Unknown Artist",
    trackName: trackMetadata.track_name || "Unknown Track",
    album: trackMetadata.release_name || "Unknown Album",
    url:
      getSpotifyTrackUrl(trackMetadata.additional_info) ||
      `https://listenbrainz.org/user/${encodeURIComponent(username)}/`,
    albumArt: albumArt.albumArt,
    albumArtLarge: albumArt.albumArtLarge,
  };
};

router.get("/", async (_req, res) => {
  try {
    if (cachedResponse && cachedResponse.expiresAt > Date.now()) {
      return res.json(cachedResponse.track);
    }

    const username = getUsername();
    const data = await fetchJson(
      `${LISTENBRAINZ_API_URL}/user/${encodeURIComponent(username)}/listens?count=1`,
    );

    const listen = data?.payload?.listens?.[0];

    if (!listen?.track_metadata?.track_name) {
      throw new Error("No recent listens found on ListenBrainz");
    }

    const albumArt = await getAlbumArt(listen.track_metadata);
    const track = toLastTrack(listen, username, albumArt);

    cachedResponse = {
      track,
      expiresAt: Date.now() + CACHE_DURATION_MILLISECONDS,
    };

    res.json(track);
  } catch (error) {
    console.error("ListenBrainz API error:", error);
    res.status(500).json({ error_description: error.message });
  }
});

export default router;
