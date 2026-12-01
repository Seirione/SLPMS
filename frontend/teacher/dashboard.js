const clamp = (num) => Math.max(0, Math.min(100, num));

function updateBar(id, value) {
  document.getElementById('val_' + id).innerText = value + ' / 100';
  const bar = document.getElementById('bar_' + id);
  bar.style.width = value + '%';
  bar.style.backgroundColor = value >= 70 ? '#16a34a' : value >= 45 ? '#f59e0b' : '#dc2626';
}

function runSimulator() {
  const alloc = document.getElementById('var_allocation').value;
  const data = document.getElementById('var_data').value;
  const review = document.getElementById('var_review').value;
  const explain = document.getElementById('var_explain').value;
  const travel = document.getElementById('var_travel').value;

  let equity = 50;
  let governance = 50;
  let sustainability = 50;
  let privacy = 50;
  let wellbeing = 50;
  const notes = [];

  // 1. Tutoring Allocation
  if (alloc === 'equal') {
    equity += 10;
    wellbeing += 5;
    notes.push('Equal Tutoring treats all flagged students the same (+10 Fairness) and is easy to schedule (+5 Teacher Workload).');
  } else if (alloc === 'need') {
    equity += 15;
    governance += 5;
    wellbeing -= 5;
    notes.push('By Student Need gives extra help to struggling and offline students (+15 Fairness) but takes more teacher planning (-5 Workload).');
  } else if (alloc === 'strict_punctuality') {
    equity -= 20;
    governance -= 5;
    notes.push('Strict Deadlines punish students who lose internet or power (-20 Fairness).');
  }

  // 2. Data Tracked + Rule 1 + Rule 4
  if (data === 'minimal') {
    sustainability += 5;
    privacy += 25;
    wellbeing += 5;
    notes.push('Basic Data Only protects student privacy (+25 Privacy) and keeps teacher reports simple (+5 Workload).');
  } else {
    sustainability -= 5;
    privacy -= 25;
    wellbeing -= 10;
    if (alloc === 'need') {
      equity += 15;
      notes.push('[Rule 1 Active] Full Tracking helps spot who needs extra help (+15 Fairness), but lowers Privacy (-25).');
    } else {
      notes.push('Full Tracking watches every click (-25 Privacy) without helping struggling students.');
    }
    if (explain === 'blackbox') {
      privacy -= 15;
      notes.push('[Rule 4 Active] Tracking everything while hiding the grading rules hurts student privacy even more (-15 extra Privacy).');
    }
  }

  // 3. Appeals + Rule 2 + Rule 3
  if (review === 'none') {
    equity -= 10;
    governance -= 20;
    wellbeing += 15;
    notes.push('No Appeals saves teachers time (+15 Workload), but computer mistakes cannot be fixed (-20 Trust).');
  } else if (review === 'spot') {
    equity += 5;
    governance += 10;
    notes.push('Random Checks catch major errors (+10 Trust) without overwhelming teachers.');
  } else if (review === 'every') {
    equity += 10;
    governance += 20;
    privacy -= 5;
    wellbeing -= 15;
    if (explain === 'published') {
      governance += 10;
      notes.push('[Rule 2 Active] Clear Reasons make every appeal fair and easy to verify (+10 extra Trust).');
    }
    if (alloc === 'strict_punctuality') {
      wellbeing -= 15;
      notes.push('[Rule 3 Active] Strict deadlines create a flood of student appeals, exhausting teachers (-15 extra Workload).');
    } else {
      notes.push('Reviewing Every Appeal protects students (+10 Fairness) but adds heavy grading work for teachers (-15 Workload).');
    }
  }

  // 4. Explanations
  if (explain === 'blackbox') {
    equity -= 10;
    governance -= 15;
    privacy -= 5;
    wellbeing += 5;
  } else {
    equity += 10;
    governance += 20;
    privacy += 5;
    wellbeing -= 5;
  }

  // 5. Student Submission & Travel Mode + Rule 5
  if (travel === 'online_first') {
    equity += 5;
    sustainability += 25;
    wellbeing += 10;
    notes.push('Online Submission First cuts student jeepney/bus trips and paper waste (+25 Sustainability) and speeds up checking (+10 Workload).');
    if (alloc === 'strict_punctuality') {
      equity -= 15;
      notes.push('[Rule 5 Active] Requiring online submission with strict late penalties hurts students with weak home signal (-15 Fairness).');
    }
  } else if (travel === 'hybrid_weekly') {
    equity += 10;
    notes.push('Weekly Campus Drop-Off gives offline students a fair way to submit (+10 Fairness) with moderate travel.');
  } else if (travel === 'campus_only') {
    equity -= 15;
    governance += 5;
    sustainability -= 25;
    privacy += 5;
    wellbeing -= 15;
    notes.push('In-Person Campus Only forces every student to commute and print paper (-25 Sustainability) and burdens rural students (-15 Fairness).');
  }

  updateBar('equity', clamp(equity));
  updateBar('governance', clamp(governance));
  updateBar('sustainability', clamp(sustainability));
  updateBar('privacy', clamp(privacy));
  updateBar('wellbeing', clamp(wellbeing));

  document.getElementById('tradeoffList').innerHTML = notes.map((n) => `<li>${n}</li>`).join('');
}

// --- LIVE MYSQL CLASSROOM TRACKING ---
let supportChart = null;
const apiBase = (typeof CONFIG !== 'undefined' && CONFIG.API_BASE_URL)
  ? CONFIG.API_BASE_URL
  : 'http://localhost:3007/api';

function updateChart(students) {
  if (typeof Chart === 'undefined') return;
  const ctx = document.getElementById('supportChart').getContext('2d');
  const labels = students.map((s) => s.student_name);
  const scores = students.map((s) => s.percentage);
  const colors = students.map((s) => (s.needs_support ? '#ef4444' : '#22c55e'));

  if (supportChart) {
    supportChart.data.labels = labels;
    supportChart.data.datasets[0].data = scores;
    supportChart.data.datasets[0].backgroundColor = colors;
    supportChart.update('none');
    return;
  }

  supportChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Net Score (%)', data: scores, backgroundColor: colors, borderRadius: 6 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, max: 100 } },
      plugins: { legend: { display: false } }
    }
  });
}

async function loadTracking() {
  try {
    const res = await fetch(`${apiBase}/tracking`);
    const data = await res.json();

    if (!res.ok || !data.rules) {
      document.getElementById('ruleSummary').innerText =
        `Server notice: ${data.error || 'Waiting for backend response...'}`;
      return;
    }

    const students = data.students || [];

    document.getElementById('ruleSummary').innerText =
      `Activities: ${data.total_activities} | Penalty: -${data.rules.penalty_per_miss} pts/miss | Max Misses: ${data.rules.max_allowed_misses}`;

    updateChart(students);

    if (students.length === 0) {
      document.getElementById('trackingBody').innerHTML = `
        <tr>
          <td colspan="6" class="empty-row">No student submissions recorded yet.</td>
        </tr>
      `;
      return;
    }

    document.getElementById('trackingBody').innerHTML = students.map((s) => `
      <tr>
        <td><strong>${s.student_name}</strong></td>
        <td>${s.completed}</td>
        <td>${s.misses}</td>
        <td><strong>${s.net_score} (${s.percentage}%)</strong></td>
        <td>${s.preferred_mode}</td>
        <td>
          <span class="${s.needs_support ? 'badge-danger' : 'badge-ok'}">
            ${s.needs_support ? 'NEEDS SUPPORT' : 'ON TRACK'}
          </span>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    document.getElementById('ruleSummary').innerText =
      'Offline / Demo Mode: Start backend server to sync live student submissions.';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Attach simulator select listeners
  ['var_allocation', 'var_data', 'var_review', 'var_explain', 'var_travel'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', runSimulator);
  });

  // Attach activity publish form listener
  const activityForm = document.getElementById('activityForm');
  if (activityForm) {
    activityForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msgEl = document.getElementById('actMsg');

      const payload = {
        title: document.getElementById('title').value.trim(),
        max_score: Number(document.getElementById('max_score').value),
        deadline: document.getElementById('deadline').value,
        penalty_per_miss: Number(document.getElementById('penalty_per_miss').value),
        max_allowed_misses: Number(document.getElementById('max_allowed_misses').value)
      };

      try {
        const res = await fetch(`${apiBase}/activities`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        msgEl.innerText = data.message || ('Error: ' + data.error);
        msgEl.style.color = res.ok ? '#15803d' : '#b91c1c';

        if (res.ok) {
          e.target.reset();
          document.getElementById('max_score').value = 100;
          document.getElementById('penalty_per_miss').value = 5;
          document.getElementById('max_allowed_misses').value = 2;
          loadTracking();
        }
      } catch (err) {
        msgEl.innerText = 'Network error: Unable to reach backend server.';
        msgEl.style.color = '#b91c1c';
      }
    });
  }

  runSimulator();
  loadTracking();
  setInterval(loadTracking, 3000);
});