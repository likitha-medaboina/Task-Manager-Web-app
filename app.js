// DOM elements
const taskInput = document.getElementById('task-input');
const taskPriority = document.getElementById('task-priority');
const taskCategory = document.getElementById('task-category');
const taskDueDate = document.getElementById('task-due-date');
const addTaskBtn = document.getElementById('add-task-btn');
const taskList = document.getElementById('task-list');
const filterBtns = document.querySelectorAll('.filter-btn');
const categoryBtns = document.querySelectorAll('.category-btn');
const taskCount = document.getElementById('task-count');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const downloadBtn = document.getElementById('download-btn');
const themeToggle = document.getElementById('theme-toggle');
const helpBtn = document.getElementById('help-btn');
const helpOverlay = document.getElementById('help-overlay');
const closeHelpBtn = document.getElementById('close-help');

// Task data
let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
let currentFilter = 'all';
let currentCategory = 'all';
let searchTerm = '';
let currentTheme = localStorage.getItem('theme') || 'dark';

// Migrate old tasks to include priority and dueDate
function migrateTasks() {
    tasks = tasks.map(task => ({
        priority: 'medium',
        category: 'personal',
        dueDate: null,
        ...task
    }));
    saveTasks();
}

// Initialize app
function init() {
    if (tasks.length > 0 && !tasks[0].hasOwnProperty('category')) {
        migrateTasks();
    }
    applyTheme(currentTheme);
    renderTasks();
    updateTaskCount();
    updateEmptyState();
    updateClearButtonVisibility();
}

// Add task
function addTask() {
    const taskText = taskInput.value.trim();
    if (taskText === '') return;

    const task = {
        id: Date.now(),
        text: taskText,
        priority: taskPriority.value,
        category: taskCategory.value,
        dueDate: taskDueDate.value || null,
        completed: false,
        createdAt: new Date().toISOString()
    };

    tasks.push(task);
    saveTasks();
    renderTasks();
    updateTaskCount();
    updateEmptyState();

    // Add slide-in animation to the new task
    const newTaskElement = document.querySelector(`[data-id="${task.id}"]`);
    if (newTaskElement) {
        newTaskElement.classList.add('new-task');
        newTaskElement.addEventListener('animationend', () => {
            newTaskElement.classList.remove('new-task');
        }, { once: true });
    }

    taskInput.value = '';
    taskDueDate.value = '';
    taskInput.focus();
}

// Toggle task completion
function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveTasks();
        renderTasks();
        updateTaskCount();
    }
}

// Delete task
function deleteTask(id) {
    const taskElement = document.querySelector(`[data-id="${id}"]`);
    if (taskElement) {
        taskElement.classList.add('removing');
        taskElement.addEventListener('animationend', () => {
            tasks = tasks.filter(t => t.id !== id);
            saveTasks();
            renderTasks();
            updateTaskCount();
            updateEmptyState();
        }, { once: true });
    }
}

// Filter tasks
function filterTasks(filter) {
    currentFilter = filter;
    renderTasks();

    // Update active filter button
    filterBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === filter);
    });
}

// Filter by category
function filterCategories(category) {
    currentCategory = category;
    renderTasks();

    // Update active category button
    categoryBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.category === category);
    });
}

// Render tasks
function renderTasks() {
    let filteredTasks = tasks.filter(task => {
        if (currentFilter === 'active') return !task.completed;
        if (currentFilter === 'completed') return task.completed;
        return true;
    });

    // Apply category filter
    if (currentCategory !== 'all') {
        filteredTasks = filteredTasks.filter(task => task.category === currentCategory);
    }

    // Apply search filter
    if (searchTerm) {
        filteredTasks = filteredTasks.filter(task =>
            task.text.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }

    const today = new Date().toISOString().split('T')[0];

    taskList.innerHTML = filteredTasks.map(task => {
        const isOverdue = task.dueDate && task.dueDate < today && !task.completed;
        const dueDateDisplay = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '';

        return `
            <li class="task-item ${task.completed ? 'completed' : ''} ${isOverdue ? 'overdue' : ''}" data-id="${task.id}" draggable="true">
                <div class="drag-handle" title="Drag to reorder">⋮⋮</div>
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
                <div class="task-content">
                    <span class="task-text">${task.text}</span>
                    <div class="task-meta">
                        <span class="category-badge category-${task.category}">${task.category}</span>
                        <span class="priority-badge priority-${task.priority}">${task.priority}</span>
                        ${task.dueDate ? `<span class="due-date ${isOverdue ? 'overdue' : ''}">${isOverdue ? 'Overdue! ' : ''}${dueDateDisplay}</span>` : ''}
                    </div>
                </div>
                <button class="task-delete" title="Delete task">×</button>
            </li>
        `;
    }).join('');

    // Add event listeners to checkboxes and delete buttons
    document.querySelectorAll('.task-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            // Add click animation
            e.target.classList.add('clicked');
            e.target.addEventListener('animationend', () => {
                e.target.classList.remove('clicked');
            }, { once: true });

            const taskId = parseInt(e.target.closest('.task-item').dataset.id);
            toggleTask(taskId);
        });
    });

    document.querySelectorAll('.task-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const taskId = parseInt(e.target.closest('.task-item').dataset.id);
            deleteTask(taskId);
        });
    });

    // Drag and drop functionality
    let draggedElement = null;

    document.querySelectorAll('.task-item').forEach(item => {
        item.addEventListener('dragstart', (e) => {
            draggedElement = e.target;
            e.target.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
        });

        item.addEventListener('dragend', (e) => {
            e.target.classList.remove('dragging');
            draggedElement = null;
        });

        item.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
        });

        item.addEventListener('drop', (e) => {
            e.preventDefault();
            if (draggedElement && draggedElement !== e.target) {
                const draggedId = parseInt(draggedElement.dataset.id);
                const targetId = parseInt(e.target.closest('.task-item').dataset.id);

                if (draggedId !== targetId) {
                    reorderTasks(draggedId, targetId);
                }
            }
        });
    });
}

// Update task count
function updateTaskCount() {
    const activeTasks = tasks.filter(task => !task.completed).length;
    const totalTasks = tasks.length;

    if (totalTasks === 0) {
        taskCount.textContent = 'No tasks';
    } else if (activeTasks === 0) {
        taskCount.textContent = 'All tasks completed!';
    } else {
        taskCount.textContent = `${activeTasks} task${activeTasks === 1 ? '' : 's'} remaining`;
    }
}

// Update empty state
function updateEmptyState() {
    const hasTasks = tasks.length > 0;
    const hasVisibleTasks = taskList.children.length > 0;
    const hasSearchTerm = searchTerm.length > 0;

    if (!hasTasks) {
        emptyState.innerHTML = '<p>No tasks yet. Add one above to get started!</p>';
        emptyState.style.display = 'block';
    } else if (hasTasks && !hasVisibleTasks && hasSearchTerm) {
        emptyState.innerHTML = '<p>No matching tasks found.</p>';
        emptyState.style.display = 'block';
    } else if (hasTasks && !hasVisibleTasks && !hasSearchTerm) {
        emptyState.innerHTML = '<p>No tasks in this category.</p>';
        emptyState.style.display = 'block';
    } else {
        emptyState.style.display = 'none';
    }
}

// Save tasks to localStorage
function saveTasks() {
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

// Event listeners
addTaskBtn.addEventListener('click', addTask);

taskInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        addTask();
    }
});

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        filterTasks(btn.dataset.filter);
    });
});

categoryBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        filterCategories(btn.dataset.category);
    });
});

// Search functionality
searchInput.addEventListener('input', (e) => {
    searchTerm = e.target.value.trim();
    renderTasks();
    updateTaskCount();
    updateEmptyState();
    updateClearButtonVisibility();
});

clearSearchBtn.addEventListener('click', () => {
    searchTerm = '';
    searchInput.value = '';
    renderTasks();
    updateTaskCount();
    updateEmptyState();
    updateClearButtonVisibility();
    searchInput.focus();
});

// Update clear button visibility
function updateClearButtonVisibility() {
    clearSearchBtn.classList.toggle('hidden', !searchTerm);
}

// Reorder tasks with drag and drop
function reorderTasks(draggedId, targetId) {
    const draggedIndex = tasks.findIndex(task => task.id === draggedId);
    const targetIndex = tasks.findIndex(task => task.id === targetId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    // Remove dragged task and insert at new position
    const [draggedTask] = tasks.splice(draggedIndex, 1);
    tasks.splice(targetIndex, 0, draggedTask);

    saveTasks();
    renderTasks();
    updateTaskCount();
    updateEmptyState();
}

// Clear all filters
function clearFilters() {
    currentFilter = 'all';
    currentCategory = 'all';
    searchTerm = '';

    // Update UI
    filterBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.filter === 'all'));
    categoryBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.category === 'all'));
    searchInput.value = '';
    updateClearButtonVisibility();

    renderTasks();
    updateTaskCount();
    updateEmptyState();
}

// Help overlay functions
function showHelp() {
    helpOverlay.classList.add('show');
}

function hideHelp() {
    helpOverlay.classList.remove('show');
}

// Theme management
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeToggle.textContent = theme === 'dark' ? '🌙' : '☀️';
    themeToggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
}

function toggleTheme() {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(currentTheme);
    localStorage.setItem('theme', currentTheme);
}

// Download tasks as text file
function downloadTasks() {
    const exportDate = new Date().toLocaleDateString();
    const today = new Date().toISOString().split('T')[0];

    let content = `📋 My Tasks - Exported on ${exportDate}\n`;
    content += '=' .repeat(50) + '\n\n';

    const completedTasks = tasks.filter(task => task.completed);
    const activeTasks = tasks.filter(task => !task.completed);

    // Add completed tasks first
    completedTasks.forEach(task => {
        const status = '✅ [COMPLETED]';
        const priority = `Priority: ${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`;
        const dueInfo = task.dueDate ? `, Due: ${new Date(task.dueDate).toLocaleDateString()}` : '';
        content += `${status} ${task.text} (${priority}${dueInfo})\n`;
    });

    // Add active tasks
    activeTasks.forEach(task => {
        const isOverdue = task.dueDate && task.dueDate < today;
        const status = '○  [ACTIVE]';
        const priority = `Priority: ${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`;
        const dueInfo = task.dueDate ? `, Due: ${new Date(task.dueDate).toLocaleDateString()}` : '';
        const overdueIndicator = isOverdue ? ' ⚠️ OVERDUE' : '';
        content += `${status} ${task.text} (${priority}${dueInfo})${overdueIndicator}\n`;
    });

    // Add summary
    const completedCount = completedTasks.length;
    const totalCount = tasks.length;
    content += `\nSummary: ${completedCount} of ${totalCount} tasks completed\n`;

    // Create and download the file
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-tasks-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Event listeners
downloadBtn.addEventListener('click', downloadTasks);
themeToggle.addEventListener('click', toggleTheme);
helpBtn.addEventListener('click', showHelp);
closeHelpBtn.addEventListener('click', hideHelp);

// Close help when clicking on overlay background
helpOverlay.addEventListener('click', (e) => {
    if (e.target === helpOverlay) {
        hideHelp();
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl+N: Focus new task input
    if (e.ctrlKey && e.key === 'n') {
        e.preventDefault();
        taskInput.focus();
        return;
    }

    // Ctrl+F: Focus search input
    if (e.ctrlKey && e.key === 'f') {
        e.preventDefault();
        searchInput.focus();
        return;
    }

    // Escape: Clear filters
    if (e.key === 'Escape') {
        if (helpOverlay.classList.contains('show')) {
            hideHelp();
        } else {
            clearFilters();
        }
        return;
    }

    // ?: Show help
    if (e.key === '?') {
        e.preventDefault();
        if (helpOverlay.classList.contains('show')) {
            hideHelp();
        } else {
            showHelp();
        }
        return;
    }
});

// Initialize the app
init();