// =====================
// VERDICT CONFIG
// =====================
const VERDICT_CONFIG = {
  REAL: {
    label: "LIKELY REAL",
    cssClass: "verdict-real",
    icon: "✓",
    borderColor: "rgba(0,255,157,0.4)",
    summaryBorder: "#00ff9d",
  },
  FAKE: {
    label: "LIKELY FAKE",
    cssClass: "verdict-fake",
    icon: "✗",
    borderColor: "rgba(255,62,108,0.4)",
    summaryBorder: "#ff3e6c",
  },
  MISLEADING: {
    label: "MISLEADING",
    cssClass: "verdict-misleading",
    icon: "⚠",
    borderColor: "rgba(255,184,0,0.4)",
    summaryBorder: "#ffb800",
  },
  UNCERTAIN: {
    label: "UNCERTAIN",
    cssClass: "verdict-uncertain",
    icon: "?",
    borderColor: "rgba(139,156,244,0.4)",
    summaryBorder: "#8b9cf4",
  },
};

// =====================
// DOM ELEMENTS
// =====================
const newsInput     = document.getElementById("newsInput");
const charCount     = document.getElementById("charCount");
const analyzeBtn    = document.getElementById("analyzeBtn");
const errorMsg      = document.getElementById("errorMsg");
const scanLine      = document.getElementById("scanLine");
const resultCard    = document.getElementById("resultCard");
const resetBtn      = document.getElementById("resetBtn");

// Result elements
const verdictIcon       = document.getElementById("verdictIcon");
const verdictLabel      = document.getElementById("verdictLabel");
const verdictConfidence = document.getElementById("verdictConfidence");
const summaryBox        = document.getElementById("summaryBox");
const summaryText       = document.getElementById("summaryText");
const credScore         = document.getElementById("credScore");
const sensScore         = document.getElementById("sensScore");
const biasScore         = document.getElementById("biasScore");
const credBar           = document.getElementById("credBar");
const sensBar           = document.getElementById("sensBar");
const biasBar           = document.getElementById("biasBar");
const redFlagsList      = document.getElementById("redFlagsList");
const greenFlagsList    = document.getElementById("greenFlagsList");
const recText           = document.getElementById("recText");

// =====================
// CHAR COUNTER
// =====================
newsInput.addEventListener("input", () => {
  charCount.textContent = `${newsInput.value.length} chars`;
  errorMsg.textContent = "";
  resultCard.classList.add("hidden");
});

// =====================
// EXAMPLE CHIPS
// =====================
document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const text = chip.getAttribute("data-text");
    newsInput.value = text;
    charCount.textContent = `${text.length} chars`;
    errorMsg.textContent = "";
    resultCard.classList.add("hidden");
  });
});

// =====================
// RESET BUTTON
// =====================
resetBtn.addEventListener("click", () => {
  newsInput.value = "";
  charCount.textContent = "0 chars";
  errorMsg.textContent = "";
  resultCard.classList.add("hidden");
});

// =====================
// ANALYZE BUTTON
// =====================
analyzeBtn.addEventListener("click", analyzeNews);

async function analyzeNews() {
  const text = newsInput.value.trim();

  // Validation
  if (!text || text.length < 20) {
    errorMsg.textContent = "Please enter at least 20 characters to analyze.";
    return;
  }

  // Loading state
  setLoadingState(true);
  resultCard.classList.add("hidden");
  errorMsg.textContent = "";

  // Trigger scan line animation
  scanLine.classList.remove("active");
  void scanLine.offsetWidth; // force reflow to restart animation
  scanLine.classList.add("active");

  // System prompt for Claude
  const systemPrompt = `You are an expert fact-checking AI. Analyze news articles or claims for authenticity, bias, and misinformation.

Respond ONLY with a JSON object — no markdown, no backticks, no explanation outside JSON.

JSON structure:
{
  "verdict": "REAL" | "FAKE" | "MISLEADING" | "UNCERTAIN",
  "confidence": <number 0-100>,
  "credibilityScore": <number 0-100>,
  "sensationalismScore": <number 0-100>,
  "biasScore": <number 0-100>,
  "summary": "<2-3 sentence analysis>",
  "redFlags": ["<flag1>", "<flag2>"],
  "greenFlags": ["<flag1>", "<flag2>"],
  "recommendation": "<one actionable sentence>"
}

redFlags: things that suggest misinformation (max 4, can be empty array)
greenFlags: things that suggest credibility (max 4, can be empty array)`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: `Analyze this news claim or article:\n\n"${text}"`,
          },
        ],
      }),
    });

    const data = await response.json();
    const raw = data.content?.[0]?.text || "";
    const clean = raw.replace(/```json|```/g, "").trim();
    const result = JSON.parse(clean);

    displayResult(result);

  } catch (err) {
    errorMsg.textContent = "Analysis failed. Please try again.";
    console.error(err);
  } finally {
    setLoadingState(false);
  }
}

// =====================
// DISPLAY RESULT
// =====================
function displayResult(result) {
  const config = VERDICT_CONFIG[result.verdict] || VERDICT_CONFIG.UNCERTAIN;

  // --- Verdict Icon ---
  verdictIcon.textContent = config.icon;
  verdictIcon.className = "verdict-icon " + config.cssClass;

  // --- Verdict Label & Confidence ---
  verdictLabel.textContent = config.label;
  verdictLabel.style.color = getVerdictColor(result.verdict);
  verdictConfidence.textContent = `${result.confidence}% confidence`;

  // --- Result Card border ---
  resultCard.style.borderColor = config.borderColor;

  // --- Summary ---
  summaryText.textContent = result.summary;
  summaryBox.style.borderLeftColor = config.summaryBorder;

  // --- Score Bars (animated) ---
  setScoreBar(credScore, credBar, result.credibilityScore, "%");
  setScoreBar(sensScore, sensBar, result.sensationalismScore, "%");
  setScoreBar(biasScore, biasBar, result.biasScore, "%");

  // --- Red Flags ---
  redFlagsList.innerHTML = "";
  if (result.redFlags && result.redFlags.length > 0) {
    result.redFlags.forEach((flag, i) => {
      const item = createFlagItem(flag, "red", i);
      redFlagsList.appendChild(item);
    });
  } else {
    redFlagsList.innerHTML = `<p style="font-size:12px; color: rgba(200,216,232,0.3); font-style:italic;">None found</p>`;
  }

  // --- Green Flags ---
  greenFlagsList.innerHTML = "";
  if (result.greenFlags && result.greenFlags.length > 0) {
    result.greenFlags.forEach((flag, i) => {
      const item = createFlagItem(flag, "green", i);
      greenFlagsList.appendChild(item);
    });
  } else {
    greenFlagsList.innerHTML = `<p style="font-size:12px; color: rgba(200,216,232,0.3); font-style:italic;">None found</p>`;
  }

  // --- Recommendation ---
  recText.textContent = result.recommendation || "";

  // Show result card
  resultCard.classList.remove("hidden");
  resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

// =====================
// HELPERS
// =====================

function setLoadingState(isLoading) {
  if (isLoading) {
    analyzeBtn.disabled = true;
    analyzeBtn.innerHTML = `<span class="spinner"></span> ANALYZING...`;
  } else {
    analyzeBtn.disabled = false;
    analyzeBtn.innerHTML = `ANALYZE →`;
  }
}

function setScoreBar(labelEl, barEl, value, suffix = "") {
  labelEl.textContent = value + suffix;
  // Animate: reset then set
  barEl.style.width = "0%";
  setTimeout(() => {
    barEl.style.width = value + "%";
  }, 100);
}

function createFlagItem(text, type, index) {
  const div = document.createElement("div");
  div.className = `flag-item ${type}-flag`;
  div.style.animationDelay = `${index * 0.08}s`;

  const dot = document.createElement("span");
  dot.className = `flag-dot ${type}`;
  dot.textContent = "●";

  const span = document.createElement("span");
  span.className = "flag-text";
  span.textContent = text;

  div.appendChild(dot);
  div.appendChild(span);
  return div;
}

function getVerdictColor(verdict) {
  const colors = {
    REAL: "#00ff9d",
    FAKE: "#ff3e6c",
    MISLEADING: "#ffb800",
    UNCERTAIN: "#8b9cf4",
  };
  return colors[verdict] || "#8b9cf4";
}