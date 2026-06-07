// ============================================================
//  AI SMART CAREER ADVISOR — app.js
//  Using local proxy server for OpenAI Grok requests
// ============================================================

const USE_API = true;
const API_URL = 'http://127.0.0.1:8000/api/grok';
const OPENAI_MODEL = 'grok-1';

// ============================================================
//  STATE
// ============================================================
const state = {
  selectedSkills: new Set(),
  selectedInterests: new Set(),
  currentStep: 1
};

// ============================================================
//  STEP NAVIGATION
// ============================================================
function goToStep(step) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.step').forEach(s => {
    s.classList.remove('active', 'done');
  });

  for (let i = 1; i < step; i++) {
    const stepEl = document.querySelector(`.step[data-step="${i}"]`);
    if (stepEl) stepEl.classList.add('done');
    const num = stepEl?.querySelector('.step-num');
    if (num) num.textContent = '✓';
  }

  const activeStep = document.querySelector(`.step[data-step="${step}"]`);
  if (activeStep) {
    activeStep.classList.add('active');
    const num = activeStep.querySelector('.step-num');
    if (num) num.textContent = step;
  }

  const screen = document.getElementById(`screen${step}`);
  if (screen) screen.classList.add('active');

  state.currentStep = step;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================
//  SKILLS SELECTION
// ============================================================
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const skill = chip.dataset.skill;
    if (state.selectedSkills.has(skill)) {
      state.selectedSkills.delete(skill);
      chip.classList.remove('selected');
    } else {
      state.selectedSkills.add(skill);
      chip.classList.add('selected');
    }
    updateSkillCount();
  });
});

function updateSkillCount() {
  const count = state.selectedSkills.size;
  document.getElementById('skillCount').textContent =
    `${count} skill${count !== 1 ? 's' : ''} selected`;
  document.getElementById('nextBtn1').disabled = count < 1;
}

// ============================================================
//  INTERESTS SELECTION
// ============================================================
document.querySelectorAll('.interest-card').forEach(card => {
  card.addEventListener('click', () => {
    const interest = card.dataset.interest;
    if (state.selectedInterests.has(interest)) {
      state.selectedInterests.delete(interest);
      card.classList.remove('selected');
    } else {
      state.selectedInterests.add(interest);
      card.classList.add('selected');
    }
    updateInterestCount();
  });
});

function updateInterestCount() {
  const count = state.selectedInterests.size;
  document.getElementById('interestCount').textContent =
    `${count} interest${count !== 1 ? 's' : ''} selected`;
  document.getElementById('nextBtn2').disabled = count < 1;
}

// ============================================================
//  ANALYZE CAREER (Gemini API)
// ============================================================
async function analyzeCareer() {
  const name = document.getElementById('userName').value.trim() || 'the student';
  const year = document.querySelector('input[name="year"]:checked')?.value || 'CS student';
  const cgpa = document.querySelector('input[name="cgpa"]:checked')?.value || 'Average';
  const workPref = document.querySelector('input[name="workpref"]:checked')?.value || 'Any';
  const location = document.querySelector('input[name="location"]:checked')?.value || 'Pakistan';
  const extra = document.getElementById('extraInfo').value.trim();

  const skills = Array.from(state.selectedSkills);
  const interests = Array.from(state.selectedInterests);

  goToStep(4);

  document.getElementById('loadingState').style.display = 'flex';
  document.getElementById('resultsState').style.display = 'none';
  document.getElementById('errorState').style.display = 'none';

  animateLoadingSteps();

  const prompt = buildPrompt({ name, year, cgpa, workPref, location, extra, skills, interests });

  try {
    const response = await callGeminiAPI(prompt);
    showResults(response, name);
  } catch (error) {
    showError(error);
  }
}

// ============================================================
//  LOADING ANIMATION
// ============================================================
function animateLoadingSteps() {
  const steps = document.querySelectorAll('.load-step');
  steps.forEach(s => s.classList.remove('visible'));
  const delays = [600, 1200, 1900, 2600];
  steps.forEach((step, i) => {
    setTimeout(() => step.classList.add('visible'), delays[i]);
  });
}

// ============================================================
//  BUILD PROMPT
// ============================================================
function buildPrompt({ name, year, cgpa, workPref, location, extra, skills, interests }) {
  return `You are an expert CS career counselor. Analyze this student's profile and provide a comprehensive personalized career report.

## Student Profile
- Name: ${name}
- Year: ${year} (Computer Science)
- CGPA: ${cgpa}
- Work Preference: ${workPref}
- Target Location: ${location}
- Current Skills: ${skills.join(', ')}
- Interests: ${interests.join(', ')}
${extra ? `- Additional Info: ${extra}` : ''}

## Provide a detailed career report with these sections:

### 1. Top 3 Career Paths
For each: title, why it matches this student, salary range (Pakistan + international), demand level.

### 2. Strengths Analysis
What the student is doing right based on skills and interests.

### 3. Skill Gap Analysis
Key missing skills for recommended career paths.

### 4. 6-Month Learning Roadmap
Month-by-month plan with specific courses, certifications, and free resources.

### 5. Quick Wins This Week
3-5 immediate actions they can take right now.

### 6. Job Search Strategy for ${location}
Specific platforms, companies, and strategies.

### 7. 6-Month, 1-Year, 3-Year Goals
Realistic milestones to track progress.

Be encouraging, specific, and practical.`;
}

// ============================================================
//  CALL GEMINI API
// ============================================================
async function callGeminiAPI(prompt) {
  if (!USE_API) {
    return generateMockResponse(prompt);
  }

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: prompt,
      max_output_tokens: 2500,
      temperature: 0.7
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    console.warn('API fallback:', err);
    return generateMockResponse(prompt);
  }

  const data = await response.json();
  return data.output?.[0]?.content?.[0]?.text || data.choices?.[0]?.message?.content || 'No response received.';
}

function generateMockResponse(prompt) {
  const skillsMatch = prompt.match(/Current Skills: ([^\n]+)/);
  const interestsMatch = prompt.match(/Interests: ([^\n]+)/);
  const skills = skillsMatch?.[1] || 'Selected skills';
  const interests = interestsMatch?.[1] || 'Selected interests';

  return `## Personalized Career Report\n\n### Top 3 Career Paths\n- **Software Engineering** — This path fits because you have ${skills} and enjoy ${interests}.\n- **Product Engineering** — Your interest in building products makes this a strong match.\n- **Data Analytics** — Your skillset and curiosity align with data-driven roles.\n\n### Strengths Analysis\n- You are already building a strong technical foundation.\n- You have clear interests in practical problem solving that are valuable in industry.\n\n### Skill Gap Analysis\n- Strengthen communication with portfolio projects and code reviews.\n- Add more cloud/dev tools if you want scalable product roles.\n\n### 6-Month Learning Roadmap\n1. Build a portfolio project using ${skills}.\n2. Take a focused course on ${interests}.\n3. Learn version control and deploy a simple web app.\n\n### Quick Wins This Week\n- Add one demo project to GitHub.\n- Read one industry blog or tutorial on ${interests}.\n- Reach out to a mentor or peer and ask for feedback.\n\n### Job Search Strategy\n- Apply to internships and junior roles on local job boards in Pakistan.\n- Build a LinkedIn summary that highlights ${skills} and ${interests}.\n\n### Goals\n- 6 months: finish 2 portfolio projects.\n- 1 year: land an internship or an entry-level role.\n- 3 years: lead small technical initiatives or product features.`;
}

// ============================================================
//  SHOW RESULTS
// ============================================================
function showResults(text, name) {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('errorState').style.display = 'none';

  const resultsState = document.getElementById('resultsState');
  resultsState.style.display = 'block';

  document.getElementById('resultsSubtitle').textContent =
    `Personalized career report for ${name}`;

  const html = markdownToHTML(text);
  document.getElementById('aiResponseBox').innerHTML = html;
}

// ============================================================
//  MARKDOWN → HTML
// ============================================================
function markdownToHTML(text) {
  return text
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h2>$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^[-•] (.+)$/gm, '<li>$1</li>')
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, match => `<ul>${match}</ul>`)
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/<\/ul><\/p>/g, '</ul>')
    .replace(/<p><ul>/g, '<ul>')
    .replace(/<p><h/g, '<h')
    .replace(/<\/h(\d)><\/p>/g, '</h$1>');
}

// ============================================================
//  SHOW ERROR
// ============================================================
function showError(error) {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('resultsState').style.display = 'none';

  const errorState = document.getElementById('errorState');
  errorState.style.display = 'flex';
  errorState.querySelector('h2').textContent = 'API Error';
  errorState.querySelectorAll('p')[0].textContent = error.message;
}

// ============================================================
//  PRINT
// ============================================================
function printReport() {
  window.print();
}

// ============================================================
//  INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  goToStep(1);
});
