// Regions are [x, y, width, height] as fractions (0-1) of the image.
(() => {
  const credibility = { text: "How credible is this news item?", low: "Not at all credible", high: "Completely credible" };
  const clarity = { text: "How easy was it to tell what the image shows?", low: "Very hard", high: "Very easy" };
  const newsRegions = {
    source: [0.04, 0.035, 0.92, 0.095],
    headline: [0.04, 0.14, 0.92, 0.22],
    image: [0.04, 0.38, 0.92, 0.54],
  };
  const news = (id) => ({ id, src: `images/${id}.svg`, type: "news", regions: newsRegions, question: credibility });

  window.PRACTICE = {
    id: "targets", src: "images/targets.svg", type: "practice", question: clarity,
    regions: {
      "target 1": [0.0, 0.0, 0.2, 0.2667], "target 2": [0.8, 0.0, 0.2, 0.2667],
      "target 3": [0.4, 0.3667, 0.2, 0.2667],
      "target 4": [0.0, 0.7333, 0.2, 0.2667], "target 5": [0.8, 0.7333, 0.2, 0.2667],
    },
  };
  window.STIMULI = [
    news("news-bridge"), news("news-fruit"), news("news-wave"), news("news-meteor"),
  ];
})();
