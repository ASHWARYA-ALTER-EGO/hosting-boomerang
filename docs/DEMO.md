# Demo guide

Every button writes to the real backend and database. Nothing on the page is a front-end simulation.

The fastest check: open **Proof** and press **Run all six**. It takes about twenty seconds and passes or fails six scenarios.

## The five minute version

### 1. An outage and the retries

1. Open **Relay**. You already have a private endpoint.
2. Under *Make it misbehave*, choose **Server down**.
3. Press **Send 5 at once**.

Five packets leave your system, reach the gate, are turned away (the line to the destination is red and dashed) and wait below Boomerang for their next try. Click one: each attempt is listed with the answer it got.

### 2. Recovery

1. Choose **Working**.
2. Click a packet that is waiting, or wait for the next retry.

The packet flies through the gate to the destination and lands in the *delivered* lane. Events that already gave up can be brought back with **Replay** in the activity card.

### 3. Cancel

Make the catcher **Down**, press **Send 1 payment**, click the packet, press **Cancel**. It moves to the *cancelled* lane and makes no further attempts.

### 4. The charge-twice bug

1. Choose **Network drops** and untick **Receiver ignores repeats**.
2. Press **Send 1 payment**.

the **Receiver record** tab says a customer was charged twice and lists both requests. Tick the box, send another, and the second request is ignored.

### 5. The same event twice

Press **Send 1 payment**, then **Send a duplicate**. The message says it was already stored. The event list does not grow, and the catcher is contacted once.

### 6. Your own server

Choose **My own URL** and click an example, or paste a public `https` address (for example one from webhook.site) and press **Save address**, then **Send a test event to my server**. Send an event: the activity card shows your server's real status code and body. A private address, such as `http://localhost`, is refused with the reason.

### 7. From a terminal

Copy the `curl` command from *Send from your own code* and run it twice. The first answer is `202`, the second `200` with `duplicate: true`.

### 8. The power cut

Press **Simulate a power cut**, then **Send 5 at once**. The receiver is off for 10 seconds and comes back by itself. The retries that were waiting then get through.
