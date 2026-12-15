window.ATS_FINDER_CONFIG = {
  apifyActorUrl: "https://apify.com/kdata-works/ats-jobs-monitor",
  affiliateRef: "g2i118",
  siteOrigin: "https://minjuuuun.github.io/ats-job-feed-finder",
  apifyLink: function(sourceTag) {
    var base = this.apifyActorUrl;
    var q = [];
    if (this.affiliateRef) q.push("fpr=" + encodeURIComponent(this.affiliateRef));
    if (sourceTag) q.push("utm_source=" + encodeURIComponent("ats-feed-finder") + "&utm_content=" + encodeURIComponent(sourceTag));
    return q.length ? base + "?" + q.join("&") : base;
  }
};
