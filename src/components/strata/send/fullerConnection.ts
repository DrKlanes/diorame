// A connection whose outgoing queue does not run dry (v3.31.50). Trystero hands the browser the next 64 KB piece once less
// than 64 KB are waiting to leave: a round trip of mobile data (~100 ms) is longer than that lasts, and the line goes idle
// between pieces. Asking for the next one a piece earlier sends twice as fast with 40 ms of delay each way and as fast as
// before with 1 % of packets lost, where the limit is another [measured: docs/mobile-parallax-investigacion.md §15].
// Trystero has no setting for it: it takes the connection's constructor (`rtcPolyfill`) and reads the threshold from the
// channel every time [checked in core 0.27.0: peer.mjs `setupDataChannel`, peer-transport.mjs]. It writes its own when
// the channel appears; this one is written when it opens, before any piece.
const QUEUE_LOW_BYTES = 128 * 1024;

export const fullerConnection = function (config?: RTCConfiguration): RTCPeerConnection {
	const connection = new RTCPeerConnection(config);
	const fill = (channel: RTCDataChannel) => { channel.addEventListener('open', () => { channel.bufferedAmountLowThreshold = QUEUE_LOW_BYTES; }); };
	const create = connection.createDataChannel.bind(connection);
	connection.createDataChannel = (label, options) => { const channel = create(label, options); fill(channel); return channel; };
	connection.addEventListener('datachannel', event => fill(event.channel));
	return connection;
	// Called with `new`: a function that returns an object gives that object.
} as unknown as typeof RTCPeerConnection;
