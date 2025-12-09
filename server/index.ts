async function getUserFromToken(cookieHeader: string | null) {
  if (!cookieHeader) {
    return null;
  }
  const cookies = new Bun.CookieMap(cookieHeader);
  const token = cookies.get("X-Token");
  if (!token) {
    return null;
  }
  if (token === "test-token") {
    return { userId: "test-user" };
  }
  return null;
}

const topicName = "the-group-chat";

const server = Bun.serve({
  async fetch(req, server) {
    const user = await getUserFromToken(req.headers.get("cookie"));
    if (!user) {
      return new Response("Unauthorized", { status: 401 });
    }
    const success = server.upgrade(req, {
      data: { userId: user.userId },
    });
    if (success) {
      return undefined;
    }
    return new Response("Unauthorized", { status: 401 });
  },
  websocket: {
    // TypeScript: specify the type of ws.data like this
    data: {} as { userId: string },

    open(ws) {
      const msg = `${ws.data.userId} has entered the chat`;
      ws.subscribe(topicName);
      server.publish(topicName, msg);
    },
    message(ws, message) {
      // the server re-broadcasts incoming messages to everyone
      server.publish(topicName, `${ws.data.userId}: ${message}`);
    },
    close(ws) {
      const msg = `${ws.data.userId} has left the chat`;
      server.publish(topicName, msg);
      ws.unsubscribe(topicName);
    },
  },
});

console.log(`Listening on ${server.hostname}:${server.port}`);

setInterval(() => {
  const currentTime = new Date().toLocaleTimeString();
  const message = `{"timestamp": "${currentTime}", "update": "periodic status update"}`;

  // Use the 'server' instance to publish to ALL subscribers of the topic
  server.publish(topicName, message);
  console.log(`Broadcast message sent to "${topicName}" at ${currentTime}`);
}, 3000); // Broadcast every 3000 milliseconds (3 seconds)
