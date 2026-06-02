const STORAGE_KEY = 'workout-mini-app:v1';

const state = {
  data: loadState(),
  screen: 'home',
  draft: null,
  selectedDate: todayIso(),
  selectedWorkoutId: null,
};

const root = document.getElementById('root');

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function makeId() {
  return crypto.randomUUID();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { workouts: [], exercises: [] };
  } catch {
    return { workouts: [], exercises: [] };
  }
}

function persist(data) {
  state.data = data;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  render();
}

function setScreen(screen) {
  state.screen = screen;
  render();
}

function daysAgo(date) {
  const start = new Date(`${date}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - start) / 86400000);

  if (diff === 0) return 'сегодня';
  if (diff === 1) return '1 день назад';
  if (diff > 1 && diff < 5) return `${diff} дня назад`;
  return `${diff} дней назад`;
}

function formatDate(date) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function latestWorkout() {
  return [...state.data.workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
}

function upsertExercise(name) {
  const normalized = name.trim();
  const found = state.data.exercises.find(
    (exercise) => exercise.name.toLowerCase() === normalized.toLowerCase(),
  );

  if (found) return found;

  const exercise = {
    id: makeId(),
    name: normalized,
    createdAt: new Date().toISOString(),
  };

  state.data = {
    ...state.data,
    exercises: [exercise, ...state.data.exercises],
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  return exercise;
}

function saveWorkout() {
  persist({
    ...state.data,
    workouts: [{ ...state.draft, createdAt: new Date().toISOString() }, ...state.data.workouts],
  });
  state.draft = null;
  state.screen = 'home';
  render();
}

function render() {
  root.innerHTML = `
    <div class="app-shell">
      <main class="content">${renderScreen()}</main>
      ${renderBottomNav()}
    </div>
  `;
  bindEvents();
}

function renderScreen() {
  if (state.screen === 'create') return renderCreateWorkout();
  if (state.screen === 'workout') return renderWorkoutDraft();
  if (state.screen === 'calendar') return renderCalendar();
  if (state.screen === 'view') return renderWorkoutView();
  if (state.screen === 'exercises') return renderExercises();
  return renderHome();
}

function renderHome() {
  const workout = latestWorkout();

  return `
    <section class="screen">
      <header class="top-bar">
        <div>
          <p class="eyebrow">MVP</p>
          <h1>Тренировки</h1>
        </div>
        <span class="header-icon">🏋️</span>
      </header>

      <div class="hero-panel">
        ${
          workout
            ? `<p>Последняя тренировка</p><strong>${daysAgo(workout.date)}</strong><span>${escapeHtml(workout.name)}</span>`
            : '<p>Тренировок пока нет</p><strong>Начните первую</strong><span>Силовая или кардио, как удобно сегодня.</span>'
        }
      </div>

      <div class="actions">
        <button class="button primary" data-action="go-create">Начать тренировку</button>
        <button class="button secondary" data-action="go-exercises">Мои упражнения</button>
      </div>
    </section>
  `;
}

function renderCreateWorkout() {
  return `
    <section class="screen">
      <header class="compact-header">
        <button class="text-button" data-action="go-home">Назад</button>
        <h1>Новая тренировка</h1>
      </header>

      <form class="form" data-form="create-workout">
        <label>
          Тип тренировки
          <div class="segment">
            <button type="button" class="selected" data-type-button="strength">Силовая</button>
            <button type="button" data-type-button="cardio">Кардио</button>
          </div>
        </label>

        <label>
          Название тренировки
          <input name="name" value="Силовая тренировка" />
        </label>

        <label>
          Дата
          <input type="date" name="date" value="${todayIso()}" />
        </label>

        <input type="hidden" name="type" value="strength" />
        <button class="button primary" type="submit">Создать тренировку</button>
      </form>
    </section>
  `;
}

function renderWorkoutDraft() {
  if (!state.draft) return renderHome();
  const entries = renderEntries(state.draft.entries, state.draft.type);

  return `
    <section class="screen">
      <header class="compact-header">
        <button class="text-button" data-action="go-create">Назад</button>
        <div>
          <h1>${escapeHtml(state.draft.name)}</h1>
          <p>${formatDate(state.draft.date)}</p>
        </div>
      </header>

      <form class="exercise-form" data-form="add-entry">
        <label>
          <span>Добавить упражнение</span>
          <div class="search-input">
            <span>⌕</span>
            <input name="exercise" list="exercise-options" placeholder="Введите название" autocomplete="off" />
          </div>
          <datalist id="exercise-options">
            ${state.data.exercises
              .map((exercise) => `<option value="${escapeHtml(exercise.name)}"></option>`)
              .join('')}
          </datalist>
        </label>

        ${
          state.draft.type === 'strength'
            ? `<div class="two-columns">
                <label>Повторы<input name="repeats" inputmode="numeric" required /></label>
                <label>Вес, кг<input name="weight" inputmode="decimal" required /></label>
              </div>`
            : '<label>Время, минут<input name="duration" inputmode="numeric" required /></label>'
        }

        <button class="button secondary" type="submit">+ Сохранить упражнение</button>
      </form>

      ${entries}

      <button class="button primary sticky-save" data-action="save-workout" ${
        state.draft.entries.length === 0 ? 'disabled' : ''
      }>
        Сохранить тренировку
      </button>
    </section>
  `;
}

function renderCalendar() {
  const current = new Date(`${state.selectedDate}T00:00:00`);
  const year = current.getFullYear();
  const month = current.getMonth();
  const monthStart = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (monthStart.getDay() + 6) % 7;
  const workoutDates = new Set(state.data.workouts.map((workout) => workout.date));
  const selectedWorkouts = state.data.workouts.filter((workout) => workout.date === state.selectedDate);
  const cells = [];

  for (let index = 0; index < offset; index += 1) {
    cells.push('<span></span>');
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day).toISOString().slice(0, 10);
    cells.push(`
      <button class="day ${date === state.selectedDate ? 'selected-day' : ''}" data-date="${date}">
        ${day}
        ${workoutDates.has(date) ? '<span class="dot">●</span>' : ''}
      </button>
    `);
  }

  return `
    <section class="screen">
      <header class="top-bar">
        <div>
          <p class="eyebrow">История</p>
          <h1>Календарь</h1>
        </div>
        <span class="header-icon">📅</span>
      </header>

      <div class="month-title">
        <button class="month-button" data-action="prev-month" aria-label="Предыдущий месяц">‹</button>
        <span>${new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(current)}</span>
        <button class="month-button" data-action="next-month" aria-label="Следующий месяц">›</button>
      </div>

      <div class="calendar-grid weekday-grid">
        ${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => `<span>${day}</span>`).join('')}
      </div>

      <div class="calendar-grid">${cells.join('')}</div>

      <div class="day-workouts">
        <h2>${formatDate(state.selectedDate)}</h2>
        ${
          selectedWorkouts.length === 0
            ? '<p class="empty">На этот день тренировок нет.</p>'
            : selectedWorkouts
                .map(
                  (workout) => `
                    <button class="workout-row" data-workout-id="${workout.id}">
                      <span>${escapeHtml(workout.name)}</span>
                      <small>${workout.type === 'strength' ? 'Силовая' : 'Кардио'}</small>
                    </button>
                  `,
                )
                .join('')
        }
      </div>
    </section>
  `;
}

function renderWorkoutView() {
  const workout = state.data.workouts.find((item) => item.id === state.selectedWorkoutId);
  if (!workout) return renderCalendar();

  return `
    <section class="screen">
      <header class="compact-header">
        <button class="text-button" data-action="go-calendar">Назад</button>
        <div>
          <h1>${escapeHtml(workout.name)}</h1>
          <p>${formatDate(workout.date)}</p>
        </div>
      </header>

      ${renderEntries(workout.entries, workout.type)}
    </section>
  `;
}

function renderExercises() {
  return `
    <section class="screen">
      <header class="compact-header">
        <button class="text-button" data-action="go-home">Назад</button>
        <h1>Мои упражнения</h1>
      </header>

      ${
        state.data.exercises.length === 0
          ? '<p class="empty">Упражнения появятся после первой тренировки.</p>'
          : `<div class="exercise-list">
              ${state.data.exercises
                .map(
                  (exercise) => `
                    <form class="exercise-row" data-form="edit-exercise" data-exercise-id="${exercise.id}">
                      <input name="name" value="${escapeHtml(exercise.name)}" />
                      <div>
                        <button class="icon-button" title="Сохранить" type="submit">✓</button>
                        <button class="icon-button danger" title="Удалить" type="button" data-delete-exercise="${exercise.id}">×</button>
                      </div>
                    </form>
                  `,
                )
                .join('')}
            </div>`
      }
    </section>
  `;
}

function renderEntries(entries, type) {
  if (entries.length === 0) {
    return '<p class="empty">Пока нет добавленных упражнений.</p>';
  }

  return `
    <div class="entries">
      ${entries
        .map(
          (entry) => `
            <div class="entry-card">
              <strong>${escapeHtml(entry.exerciseName)}</strong>
              <span>${
                type === 'strength'
                  ? `${entry.repeats} повторов — ${entry.weight} кг`
                  : `${entry.durationMinutes} минут`
              }</span>
            </div>
          `,
        )
        .join('')}
    </div>
  `;
}

function renderBottomNav() {
  return `
    <nav class="bottom-nav">
      <button class="${state.screen === 'home' ? 'active' : ''}" data-action="go-home">
        <span>⌂</span>
        Главная
      </button>
      <button class="${state.screen === 'calendar' ? 'active' : ''}" data-action="go-calendar">
        <span>□</span>
        Календарь
      </button>
      <button class="primary-tab" data-action="go-create">
        <span>+</span>
        Начать
      </button>
    </nav>
  `;
}

function bindEvents() {
  root.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', () => handleAction(button.dataset.action));
  });

  root.querySelectorAll('[data-date]').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedDate = button.dataset.date;
      render();
    });
  });

  root.querySelectorAll('[data-workout-id]').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedWorkoutId = button.dataset.workoutId;
      setScreen('view');
    });
  });

  root.querySelectorAll('[data-type-button]').forEach((button) => {
    button.addEventListener('click', () => selectWorkoutType(button.dataset.typeButton));
  });

  root.querySelectorAll('[data-delete-exercise]').forEach((button) => {
    button.addEventListener('click', () => deleteExercise(button.dataset.deleteExercise));
  });

  const createForm = root.querySelector('[data-form="create-workout"]');
  if (createForm) {
    createForm.addEventListener('submit', createWorkout);
  }

  const entryForm = root.querySelector('[data-form="add-entry"]');
  if (entryForm) {
    entryForm.addEventListener('submit', addEntry);
  }

  root.querySelectorAll('[data-form="edit-exercise"]').forEach((form) => {
    form.addEventListener('submit', renameExercise);
  });
}

function handleAction(action) {
  if (action === 'go-home') setScreen('home');
  if (action === 'go-create') setScreen('create');
  if (action === 'go-calendar') setScreen('calendar');
  if (action === 'go-exercises') setScreen('exercises');
  if (action === 'save-workout') saveWorkout();
  if (action === 'prev-month') changeMonth(-1);
  if (action === 'next-month') changeMonth(1);
}

function selectWorkoutType(type) {
  const form = root.querySelector('[data-form="create-workout"]');
  const nameInput = form.elements.name;
  form.elements.type.value = type;
  nameInput.value = type === 'strength' ? 'Силовая тренировка' : 'Кардио тренировка';

  form.querySelectorAll('[data-type-button]').forEach((button) => {
    button.classList.toggle('selected', button.dataset.typeButton === type);
  });
}

function createWorkout(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const type = form.elements.type.value;

  state.draft = {
    id: makeId(),
    name:
      form.elements.name.value.trim() ||
      (type === 'strength' ? 'Силовая тренировка' : 'Кардио тренировка'),
    date: form.elements.date.value || todayIso(),
    type,
    entries: [],
  };
  setScreen('workout');
}

function addEntry(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const exerciseName = form.elements.exercise.value.trim();
  if (!exerciseName) return;

  const exercise = upsertExercise(exerciseName);
  const entry = {
    id: makeId(),
    workoutId: state.draft.id,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    repeats: state.draft.type === 'strength' ? Number(form.elements.repeats.value) : null,
    weight: state.draft.type === 'strength' ? Number(form.elements.weight.value) : null,
    durationMinutes: state.draft.type === 'cardio' ? Number(form.elements.duration.value) : null,
  };

  state.draft = {
    ...state.draft,
    entries: [...state.draft.entries, entry],
  };
  render();
}

function changeMonth(direction) {
  const current = new Date(`${state.selectedDate}T00:00:00`);
  const next = new Date(current.getFullYear(), current.getMonth() + direction, 1);
  state.selectedDate = next.toISOString().slice(0, 10);
  render();
}

function renameExercise(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const id = form.dataset.exerciseId;
  const name = form.elements.name.value.trim();
  if (!name) return;

  persist({
    ...state.data,
    exercises: state.data.exercises.map((exercise) =>
      exercise.id === id ? { ...exercise, name } : exercise,
    ),
  });
}

function deleteExercise(id) {
  persist({
    ...state.data,
    exercises: state.data.exercises.filter((exercise) => exercise.id !== id),
  });
}

render();
