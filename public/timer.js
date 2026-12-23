// Timers in a hidden tab are slowed down. This one, in a worker, is not, so a host can switch tabs.
setInterval(()=>postMessage(0),100);
