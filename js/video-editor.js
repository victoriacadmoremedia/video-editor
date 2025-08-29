$(function () {
  const $timeline = $(".timeline__track");
  const $wrapper = $(".timeline__wrapper");
  const $ruler = $(".timeline__ruler");
  const $slider = $("#timeline__zoom-slider");
  const $playhead = $("<div class='timeline__playhead'></div>").appendTo($timeline);
  const $currentInput = $(".timeline__current");
  const $totalDisplay = $(".timeline__total");
  const $clipsContainer = $(".timeline__clips");

  let videoDuration = 7200; // 2 hours example
  let currentTime = 0;
  let zoom = 50;
  let timelineWidth;
  let dragging = false;
  let selectedClip = null;

  const colors = [
    "#FFE3E3","#FFE6E5","#FFE9E7","#FFEBE9","#FFEDEB",
    "#FFF0ED","#FFF2EF","#FFF5F1","#FFF7F3","#FFF9F5",
    "#FFFCE8","#FFFAE9","#FFF8EB","#FFF6ED","#FFF4EF",
    "#FFF1F1","#FFEFF3","#FFEDE5","#FFECE7","#FFEAE9",
    "#E3FFE8","#E5FFE9","#E7FFEA","#E9FFEB","#EBFFED",
    "#EDFFF0","#EFFFEF","#F1FFF2","#F3FFF5","#F5FFF7",
    "#F7F9FF","#F9FAFF","#FBFBFF","#FCFCFF","#FEFEFF",
    "#E8F0FF","#E9F2FF","#EBF4FF","#EDF6FF","#EFF8FF",
    "#F1FAFF","#F3FCFF","#F5FEFF","#F7FFFF","#F9FFFF",
    "#FBFFFF","#FCFFFF","#FEFFFF","#FFFEF0","#FFFCF2"
  ];

  function formatTimeAdaptive(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return h > 0
      ? `${h}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`
      : `${m}:${String(s).padStart(2,"0")}`;
  }

  function updateTotalDuration() {
    $totalDisplay.text(formatTimeAdaptive(videoDuration));
  }

  function updatePlayhead(timeSec) {
    currentTime = Math.max(0, Math.min(videoDuration, timeSec));
    const pxPerSec = timelineWidth / videoDuration;
    $playhead.css("left", currentTime * pxPerSec + "px");
    $currentInput.val(formatTimeAdaptive(currentTime));

    const timelineScroll = $wrapper.scrollLeft();
    const wrapperWidth = $wrapper.width();
    const playheadLeft = $playhead.position().left;
    const padding = 20;
    let targetScroll = timelineScroll;
    if (playheadLeft < timelineScroll + padding) targetScroll = playheadLeft - padding;
    else if (playheadLeft > timelineScroll + wrapperWidth - padding) targetScroll = playheadLeft - wrapperWidth + padding;
    $wrapper.stop().animate({ scrollLeft: targetScroll }, 200);
  }

  function renderRuler() {
    $ruler.empty();
    timelineWidth = 2000 + zoom * 20;
    $ruler.css("width", timelineWidth + "px");
    $timeline.css("width", timelineWidth + "px");

    const pxPerSec = timelineWidth / videoDuration;
    const minPxPerLabel = 80;
    const possibleSteps = [10,30,60,120,300,600,900,1800,3600]; // seconds
    let majorStep = 60;

    for (let step of possibleSteps) {
      if (step * pxPerSec >= minPxPerLabel) {
        majorStep = step;
        break;
      }
    }

    const minorStep = majorStep / 10;
    const minorOpacity = zoom <= 20 ? 0 : Math.min(1, (zoom - 20) / 50);

    for (let t = 0; t <= videoDuration; t += majorStep) {
      const labelText = formatTimeAdaptive(t);
      const $major = $("<span class='tick major'>" + labelText + "</span>");
      $major.css("left", t * pxPerSec + "px");
      $ruler.append($major);

      for (let m = 1; m < 10; m++) {
        const minorTime = t + m * minorStep;
        if (minorTime > videoDuration) break;
        const $minor = $("<span class='tick minor'></span>");
        $minor.css({ left: minorTime * pxPerSec + "px", opacity: minorOpacity });
        $ruler.append($minor);
      }
    }
  }

  function renderThumbnails() {
    const pxPerSec = timelineWidth / videoDuration;
    const thumbHeight = 45;

    $clipsContainer.find(".timeline__clip").each(function() {
      const $clip = $(this);
      $clip.empty();

      const start = parseFloat($clip.data("start"));
      const end = parseFloat($clip.data("end"));
      const duration = end - start;
      const clipWidth = duration * pxPerSec;

      $clip.css({
        position: "absolute",
        left: start * pxPerSec + "px",
        top: 0,
        width: clipWidth + "px",
        height: thumbHeight + 4 + "px",
        overflow: "hidden",
        border: "1px solid #ccc"
      });

      const defaultThumbWidth = (16/9) * thumbHeight;
      const maxThumbs = Math.ceil(duration / (defaultThumbWidth / pxPerSec)) || 1;
      const thumbWidthSec = duration / maxThumbs;

      for (let i = 0; i < maxThumbs; i++) {
        const t = start + i * thumbWidthSec;
        const color = colors[i % colors.length];
        const timeText = formatTimeAdaptive(t);
        const url = `https://placehold.co/320x180/${color.slice(1)}/212121?text=${timeText}`;
        const $thumb = $(`<div class="timeline__thumb"><img src="${url}" height="${thumbHeight}" width="auto"/></div>`);

        const thumbStartPx = (t - start) * pxPerSec;
        const thumbWidthPx = Math.min(defaultThumbWidth, clipWidth - thumbStartPx);

        $thumb.css({
          position: "absolute",
          top: 0,
          left: thumbStartPx + "px",
          width: thumbWidthPx + "px",
          height: thumbHeight + "px",
          overflow: "hidden",
          borderLeft: "1px solid #eee",
          "object-fit": "cover"
        });

        $clip.append($thumb);
      }
    });
  }

  function initClip() {
    const $clip = $("<div class='timeline__clip'></div>");
    $clipsContainer.append($clip);
    $clip.data("start",0).data("end",videoDuration);
  }

  // Playhead drag only
  $playhead.on("mousedown", function(e){ dragging=true; e.preventDefault(); });
  $(document).on("mousemove", function(e){
    if(!dragging) return;
    const offsetX = e.pageX - $timeline.offset().left + $wrapper.scrollLeft();
    updatePlayhead(offsetX / (timelineWidth / videoDuration));
  });
  $(document).on("mouseup", function(){ dragging=false; });

  // Input
  $currentInput.on("change", function(){
    const parts = $(this).val().split(":").map(Number);
    if(parts.length===3) updatePlayhead(parts[0]*3600 + parts[1]*60 + parts[2]);
    else if(parts.length===2) updatePlayhead(parts[0]*60 + parts[1]);
  });

  function updateRangeBackground() {
    const value = $slider.val();
    const min = $slider.attr('min')||0;
    const max = $slider.attr('max')||100;
    const percent = ((value - min)/(max-min))*100;
    $slider.css('--range-percent', percent + '%');
  }

  $slider.on("input", function(){
    zoom=parseInt($(this).val(),10);
    renderRuler();
    renderThumbnails();
    updateRangeBackground();
  });
  $(".timeline__zoom-in").on("click", function(){ if(zoom<100)$slider.val(zoom+10).trigger("input"); });
  $(".timeline__zoom-out").on("click", function(){ if(zoom>0)$slider.val(zoom-10).trigger("input"); });
  $(".timeline__fit").on("click", function(){
    const wrapperWidth = $wrapper.width();
    let fitZoom = (wrapperWidth - 2000) / 20;
    fitZoom = Math.max(0, Math.min(100, fitZoom));
    zoom = fitZoom;
    $slider.val(zoom).trigger("input");
  });

  // Clip selection
  $clipsContainer.on("click", ".timeline__clip", function(e){
    if(dragging) return;
    $(".timeline__clip.selected").removeClass("selected");
    $(this).addClass("selected");
    selectedClip = $(this);
    addHandles($(this));
  });

  function addHandles($clip){
    $clip.find(".handle").remove();
    const $left = $("<div class='handle left'></div>");
    const $right = $("<div class='handle right'></div>");
    $clip.append($left, $right);

    let startX, initStart, initEnd;

    $left.on("mousedown", function(e){
      e.stopPropagation();
      startX = e.pageX;
      initStart = parseFloat($clip.data("start"));
      initEnd = parseFloat($clip.data("end"));
      $(document).on("mousemove.resizeLeft", function(e2){
        let pxPerSec = timelineWidth / videoDuration;
        let deltaSec = (e2.pageX - startX)/pxPerSec;
        let newStart = Math.max(0, Math.min(initEnd-1, initStart+deltaSec));
        // Adjust preceding clip if needed
        const $prev = $clip.prev(".timeline__clip");
        if($prev.length){
          const prevEnd = parseFloat($prev.data("end"));
          if(newStart < parseFloat($prev.data("start"))){
            $prev.data("end", newStart);
          }
        }
        $clip.data("start", Math.round(newStart));
        renderThumbnails();
      });
      $(document).on("mouseup.resizeLeft", function(){
        $(document).off(".resizeLeft");
      });
    });

    $right.on("mousedown", function(e){
      e.stopPropagation();
      startX = e.pageX;
      initStart = parseFloat($clip.data("start"));
      initEnd = parseFloat($clip.data("end"));
      $(document).on("mousemove.resizeRight", function(e2){
        let pxPerSec = timelineWidth / videoDuration;
        let deltaSec = (e2.pageX - startX)/pxPerSec;
        let newEnd = Math.min(videoDuration, Math.max(initStart+1, initEnd+deltaSec));
        // Adjust next clip if needed
        const $next = $clip.next(".timeline__clip");
        if($next.length){
          const nextStart = parseFloat($next.data("start"));
          if(newEnd > nextStart){
            $next.data("start", newEnd);
          }
        }
        $clip.data("end", Math.round(newEnd));
        renderThumbnails();
      });
      $(document).on("mouseup.resizeRight", function(){
        $(document).off(".resizeRight");
      });
    });
  }

  // Split
  $(".timeline__split-btn").on("click", function(){
    const splitTime = Math.round(currentTime);
    $clipsContainer.find(".timeline__clip").each(function() {
      const $clip = $(this);
      const start = parseFloat($clip.data("start"));
      const end = parseFloat($clip.data("end"));
      if(splitTime <= start || splitTime >= end) return;

      $clip.remove();
      const $leftClip = $("<div class='timeline__clip'></div>").data("start", start).data("end", splitTime);
      const $rightClip = $("<div class='timeline__clip'></div>").data("start", splitTime).data("end", end);
      $clipsContainer.append($leftClip, $rightClip);

      renderThumbnails();
      return false;
    });
  });

  initClip();
  renderRuler();
  renderThumbnails();
  updatePlayhead(0);
  updateTotalDuration();
  updateRangeBackground();
});
