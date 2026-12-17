# Demo guide

Every button writes to the real backend and database. Nothing on the page is a front-end simulation.

The fastest check: open **Proof run** and press **Run all scenarios**. It takes about twenty seconds and passes or fails six scenarios.

## The five minute version

### 1. An outage and the retries

1. Open **Relay**. You already have a private endpoint.
2. Under *How the catcher behaves*, choose **Down**.
3. Press **Send five**.

Five packets leave your system, reach the gate, are turned away (the line to the destination is red and dashed) and wait below Boomerang for their next try. Click one: each attempt is listed with the answer it got.

### 2. Recovery

1. Choose **Healthy**.
2. Click a packet that is waiting, or wait for the next retry.

The packet flies through the gate to the destination and lands in the *delivered* lane. Events that already gave up can be brought back with **Replay** in the inspector.

### 3. Cancel

Make the catcher **Down**, press **Send one**, click the packet, press **Cancel**. It moves to the *cancelled* lane and makes no further attempts.

### 4. The charge-twice bug

1. Choose **Reply lost** and turn **Receiver checks the event id** off.
2. Press **Send one**.

*What the receiver did* shows two requests, both applied, and ₹1,000 charged against ₹500 expected. Turn the check on, send another, and the second request is refused.

### 5. The same event twice

Press **Send one**, then **Send the same id again**. The message says it was already stored. The event list does not grow, and the catcher is contacted once.

### 6. Your own server

Choose **My own URL**, paste a public `https` address (for example a webhook testing site's URL) and press **Use this URL**. Send an event: the inspector shows your server's real status code and body. A private address, such as `http://localhost`, is refused with the reason.

### 7. From a terminal

Copy the `curl` command from *Your endpoint* and run it twice. The first answer is `202`, the second `200` with `duplicate: true`.
