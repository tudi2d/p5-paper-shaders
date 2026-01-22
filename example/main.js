import p5 from "p5";
import { createPaperShader, setCommonUniforms } from "p5-paper-shaders";

const sketch = (p) => {
  let myShader;

  p.setup = () => {
    p.createCanvas(600, 600, p.WEBGL);
    myShader = createPaperShader(p, "meshGradient");
  };

  p.draw = () => {
    p.background(0);

    setCommonUniforms(myShader, {
      time: 100,
      resolution: [p.width, p.height],
      scale: 1.0,
    });

    if (myShader) {
      myShader.setUniform(
        "u_distortion",
        0.5 + Math.sin(p.millis() / 2000) * 0.2,
      );

      myShader.setUniform(
        "u_colors",
        [
          0.95, 0.4, 0.3, 1, 0.3, 0.7, 0.95, 1, 0.2, 0.95, 0.6, 1, 0.95, 0.8,
          0.2, 1, 0.8, 0.3, 0.9, 1,
        ],
      );
      myShader.setUniform("u_colorsCount", 5);

      p.shader(myShader);
    }

    p.quad(-1, -1, 1, -1, 1, 1, -1, 1);
  };
};

new p5(sketch);
