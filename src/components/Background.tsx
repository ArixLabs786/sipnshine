/** Fixed colour field, wipe layer, giant flavour word and the WebGL canvas. */
const Background = () => (
  <>
    <div id="bgl" aria-hidden="true"><div id="wipe"></div><div id="bwrap"><span id="bigword">STRAWBERRY</span></div></div>
    <canvas id="gl" aria-hidden="true"></canvas>
  </>
);

export default Background;
