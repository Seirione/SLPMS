let lastActivityHash = '';
    let activitiesList = [];

    function updateMaxScoreLimit() {
      const selectedId = Number(document.getElementById('activity_id').value);
      const activity = activitiesList.find(a => a.id === selectedId);
      const scoreInput = document.getElementById('raw_score');

      if (activity && activity.max_score !== undefined) {
        scoreInput.max = activity.max_score;
        scoreInput.placeholder = `Enter your score (0 - ${activity.max_score})`;
      }
    }

    async function loadActivities() {
      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/activities`);
        const activities = await res.json();
        const currentHash = JSON.stringify(activities);

        if (currentHash === lastActivityHash) return;
        lastActivityHash = currentHash;
        activitiesList = activities;

        const select = document.getElementById('activity_id');
        const previousSelection = select.value;

        if (!activities.length) {
          select.innerHTML = '<option value="">No active quizzes available yet</option>';
          return;
        }

        select.innerHTML = activities.map(a => {
          const due = new Date(a.deadline).toLocaleString();
          return `<option value="${a.id}">${a.title} (Max: ${a.max_score} pts | Due: ${due})</option>`;
        }).join('');

        if (previousSelection) select.value = previousSelection;
        updateMaxScoreLimit();
      } catch (err) {
        console.error('Failed to sync activities:', err);
      }
    }

    document.getElementById('activity_id').addEventListener('change', updateMaxScoreLimit);

    document.getElementById('submitForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('submitBtn');
      const msgEl = document.getElementById('statusMsg');

      const studentName = document.getElementById('student_name').value.trim();
      const activityId = Number(document.getElementById('activity_id').value);
      const rawScoreStr = document.getElementById('raw_score').value.trim();
      const rawScore = Number(rawScoreStr);
      const selectedActivity = activitiesList.find(a => a.id === activityId);

      // Basic empty-field check
      if (!studentName || !activityId || rawScoreStr === '' || Number.isNaN(rawScore)) {
        msgEl.innerText = 'Error: Please complete all fields before submitting.';
        msgEl.className = 'error';
        return;
      }

      // Negative score check
      if (rawScore < 0) {
        msgEl.innerText = 'Error: Score cannot be negative.';
        msgEl.className = 'error';
        return;
      }

      // Max score check
      if (selectedActivity && rawScore > Number(selectedActivity.max_score)) {
        msgEl.innerText = `Error: Score (${rawScore}) cannot exceed the maximum score of ${selectedActivity.max_score} pts for "${selectedActivity.title}".`;
        msgEl.className = 'error';
        return;
      }

      btn.disabled = true;
      btn.innerText = 'Submitting...';
      msgEl.className = '';
      msgEl.innerText = '';

      const payload = {
        student_name: studentName,
        activity_id: activityId,
        mode: document.getElementById('mode').value,
        raw_score: rawScore
      };

      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/submissions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
          msgEl.innerText = data.error;
          msgEl.className = 'error';
        } else {
          msgEl.innerText = data.message;
          msgEl.className = 'success';
          document.getElementById('raw_score').value = '';
        }
      } catch (err) {
        msgEl.innerText = 'Network error: Unable to reach the server. Please try again.';
        msgEl.className = 'error';
      } finally {
        btn.disabled = false;
        btn.innerText = 'Submit Final Answer';
      }
    });

    loadActivities();
    setInterval(loadActivities, 3000);