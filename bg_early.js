/* Runs in <head>: apply cached BG before body paints (static HTML pages) */
(function () {
    try {
        var url = sessionStorage.getItem("lumi_bg_url");
        var mode = sessionStorage.getItem("lumi_bg_mode");
        var CLEAR = "https://cdn.phototourl.com/member/2026-07-04-eff642af-f424-4398-ac26-336e35c1dea9.png";
        if (!url && mode === "clear") url = CLEAR;
        if (!url) return;
        var css = ".hero,.bg-layer,html,body{background-image:url('" + url.replace(/'/g, "%27") + "')!important;background-size:cover!important;background-position:center center!important;background-repeat:no-repeat!important;}";
        var s = document.createElement("style");
        s.textContent = css;
        document.documentElement.appendChild(s);
    } catch (e) {}
})();