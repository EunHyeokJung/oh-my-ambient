/* global ObjC, $ */
/* eslint-disable @typescript-eslint/no-unused-vars, no-shadow-restricted-names */

ObjC.import("Foundation");

function unwrap(value) {
  if (!value) return null;
  try {
    const result = ObjC.unwrap(value);
    return result === undefined ? null : result;
  } catch (_) {
    return null;
  }
}

function valueForKey(dictionary, key) {
  if (!dictionary) return null;
  try {
    return unwrap(dictionary.valueForKey(key));
  } catch (_) {
    return null;
  }
}

function loadMediaRemote() {
  const mediaRemote = $.NSBundle.bundleWithPath(
    "/System/Library/PrivateFrameworks/MediaRemote.framework/"
  );
  return Boolean(mediaRemote && mediaRemote.load);
}

function sendMediaCommand(commandName, argument) {
  if (!loadMediaRemote()) return JSON.stringify({ ok: false });

  const requestClass = $.NSClassFromString("MRNowPlayingRequest");
  if (!requestClass) return JSON.stringify({ ok: false });

  const playerPath = requestClass.localNowPlayingPlayerPath;
  if (!playerPath) return JSON.stringify({ ok: false });

  const item = requestClass.localNowPlayingItem;
  const info = item ? item.nowPlayingInfo : null;
  const metadata = item ? item.metadata : null;
  const playbackRate = Number(
    valueForKey(info, "kMRMediaRemoteNowPlayingInfoPlaybackRate") ||
    unwrap(metadata ? metadata.playbackRate : null) ||
    0
  );
  const commandCodes = {
    previous: 5,
    next: 4,
    toggle: playbackRate > 0 ? 1 : 0,
    seek: 24,
  };
  const command = commandCodes[commandName];
  if (command === undefined) return JSON.stringify({ ok: false });

  let options = $.NSDictionary.dictionary;
  if (commandName === "seek") {
    const position = Number(argument);
    if (!Number.isFinite(position) || position < 0) {
      return JSON.stringify({ ok: false });
    }
    options = $.NSDictionary.dictionaryWithObjectForKey(
      $.NSNumber.numberWithDouble(position),
      $("kMRMediaRemoteOptionPlaybackPosition")
    );
  }

  try {
    const request = requestClass.alloc.initWithPlayerPath(playerPath);
    const completion = ObjC.block("void", ["id"], function () {});
    request.sendCommandOptionsQueueCompletion(
      command,
      options,
      $.NSOperationQueue.mainQueue,
      completion
    );
    // Give MediaRemote enough time to enqueue the command before osascript exits.
    $.NSThread.sleepForTimeInterval(0.12);
    return JSON.stringify({ ok: true, command: commandName });
  } catch (_) {
    return JSON.stringify({ ok: false });
  }
}

function run(arguments) {
  if (arguments.length > 1 && arguments[0] === "control") {
    return sendMediaCommand(arguments[1], arguments[2]);
  }

  if (arguments[0] === "sample") return sampleOnDemand();
  return JSON.stringify(readMetadata(arguments[0] === "1"));
}

// The collector writes one byte for each requested reading. EOF closes this
// helper when the agent quits. It never polls or changes the player itself.
function sampleOnDemand() {
  const input = $.NSFileHandle.fileHandleWithStandardInput;
  const output = $.NSFileHandle.fileHandleWithStandardOutput;
  const cache = { identity: null, retryAt: 0 };
  while (Number(input.readDataOfLength(1).length) === 1) {
    const metadata = readMetadata(true, cache);
    if (!metadata.title) cache.identity = null;
    output.writeData($(JSON.stringify(metadata) + "\n").dataUsingEncoding($.NSUTF8StringEncoding));
  }
}

function readMetadata(includeArtwork, cache) {
  if (!loadMediaRemote()) {
    return { available: false };
  }

  const request = $.NSClassFromString("MRNowPlayingRequest");
  if (!request) return { available: false };

  const item = request.localNowPlayingItem;
  const playerPath = request.localNowPlayingPlayerPath;
  if (!item && !playerPath) return { available: false };

  const info = item ? item.nowPlayingInfo : null;
  const client = playerPath ? playerPath.client : null;
  const metadata = item ? item.metadata : null;
  const output = {
    available: Boolean(item || playerPath),
    title: valueForKey(info, "kMRMediaRemoteNowPlayingInfoTitle"),
    artist: valueForKey(info, "kMRMediaRemoteNowPlayingInfoArtist"),
    album: valueForKey(info, "kMRMediaRemoteNowPlayingInfoAlbum"),
    duration: valueForKey(info, "kMRMediaRemoteNowPlayingInfoDuration"),
    elapsedTime:
      unwrap(metadata ? metadata.calculatedPlaybackPosition : null) ||
      valueForKey(info, "kMRMediaRemoteNowPlayingInfoElapsedTime"),
    playbackRate: valueForKey(info, "kMRMediaRemoteNowPlayingInfoPlaybackRate"),
    uniqueIdentifier: valueForKey(
      info,
      "kMRMediaRemoteNowPlayingInfoUniqueIdentifier"
    ),
    app: unwrap(client ? client.displayName : null),
    bundleIdentifier: unwrap(client ? client.bundleIdentifier : null),
  };

  if (cache) {
    const identity = JSON.stringify([output.title, output.artist, output.album]);
    includeArtwork = Boolean(output.title) && (identity !== cache.identity || Date.now() >= cache.retryAt);
    if (includeArtwork) {
      cache.identity = identity;
      cache.retryAt = Date.now() + 60000;
    }
  }

  if (includeArtwork) {
    try {
      const artworkData = info
        ? info.valueForKey("kMRMediaRemoteNowPlayingInfoArtworkData")
        : null;
      output.artworkMimeType = valueForKey(
        info,
        "kMRMediaRemoteNowPlayingInfoArtworkMIMEType"
      );
      output.artworkBase64 = artworkData && artworkData.length <= 5000000
        ? unwrap(artworkData.base64EncodedStringWithOptions(0))
        : null;
    } catch (_) {
      output.artworkBase64 = null;
    }
  }

  return output;
}
