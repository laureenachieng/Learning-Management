// app.js
// A complete Node.js Express REST API for managing "courses" stored in a JSON file (courses.json).
// Features:
// - CRUD endpoints: create, read all, read one, update, delete
// - Data stored in courses.json (auto-created if missing)
// - Validation for required fields, date format (YYYY-MM-DD), and status values
// - Auto-incrementing id starting from 1
// - created_at timestamp auto-generated on creation
// - Basic error handling for common failure scenarios
// - Server runs on port 5000

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();

// Middleware to parse JSON request bodies
app.use(express.json());

// Path to the JSON data file
const DATA_FILE = path.join(__dirname, 'courses.json');

// In-memory cache of courses (loaded from the JSON file on startup)
let courses = [];

// Valid statuses for a course
const VALID_STATUSES = ['Not Started', 'In Progress', 'Completed'];

// Helper: Validate date string in YYYY-MM-DD and ensure it's a real date
function isValidDateYYYYMMDD(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return false;

  // Ensure the components actually match (e.g., 2023-02-30 is invalid)
  const [year, month, day] = dateStr.split('-').map(Number);
  return (
    date.getUTCFullYear() === year &&
    (date.getUTCMonth() + 1) === month &&
    date.getUTCDate() === day
  );
}

// Helper: Load courses from the JSON file
function loadCourses() {
  try {
    // If the file doesn't exist yet, create it with an empty array
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify([]), 'utf8');
      return [];
    }

    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return data ? JSON.parse(data) : [];
  } catch (err) {
    console.error('Error reading courses data:', err);
    throw err;
  }
}

// Helper: Save courses to the JSON file
function saveCourses(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing courses data:', err);
    throw err;
  }
}

// Initialize in-memory data by loading from file
try {
  courses = loadCourses();
} catch (err) {
  // If loading fails, start with an empty array to keep the app running
  courses = [];
}

// -------------------- Routes --------------------

// POST /api/courses
// Create a new course
app.post('/api/courses', (req, res) => {
  const { name, description, target_date, status } = req.body;

  // 4. Validation: required fields
  if (!name || !description || !target_date || !status) {
    return res.status(400).json({
      error: 'Missing required fields: name, description, target_date, status',
    });
  }

  // 4. Validation: status value
  if (!VALID_STATUSES.includes(status)) {
    return res
      .status(400)
      .json({ error: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}` });
  }

  // 4. Validation: target_date format
  if (!isValidDateYYYYMMDD(target_date)) {
    return res
      .status(400)
      .json({ error: 'target_date must be in format YYYY-MM-DD and be a valid date' });
  }

  // 4. Auto-generate id (increment from current max)
  const maxId = courses.length > 0 ? Math.max(...courses.map((c) => c.id)) : 0;
  const newId = maxId + 1;

  // 4. Create course object
  const newCourse = {
    id: newId,
    name,
    description,
    target_date,
    status,
    created_at: new Date().toISOString(), // 4. Auto-generated timestamp
  };

  // 5. Save to file (with error handling)
  try {
    courses.push(newCourse);
    saveCourses(courses);
    return res.status(201).json(newCourse);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save course data' });
  }
});

// GET /api/courses
// Get all courses
app.get('/api/courses', (req, res) => {
  res.json(courses);
});

// GET /api/courses/:id
// Get a specific course by id
app.get('/api/courses/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid course id' });
  }

  const course = courses.find((c) => c.id === id);
  if (!course) {
    return res.status(404).json({ error: 'Course not found' });
  }

  res.json(course);
});

// PUT /api/courses/:id
// Update a course (requires all fields)
app.put('/api/courses/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid course id' });
  }

  const index = courses.findIndex((c) => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Course not found' });
  }

  const { name, description, target_date, status } = req.body;

  // 5. Validation: required fields for update
  if (!name || !description || !target_date || !status) {
    return res.status(400).json({
      error: 'Missing required fields: name, description, target_date, status',
    });
  }

  // 5. Validation: status value
  if (!VALID_STATUSES.includes(status)) {
    return res
      .status(400)
      .json({ error: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}` });
  }

  // 5. Validation: target_date format
  if (!isValidDateYYYYMMDD(target_date)) {
    return res
      .status(400)
      .json({ error: 'target_date must be in format YYYY-MM-DD and be a valid date' });
  }

  // 4. Preserve created_at, update fields
  const updatedCourse = {
    id,
    name,
    description,
    target_date,
    status,
    created_at: courses[index].created_at,
  };

  // 5. Save updated data
  courses[index] = updatedCourse;
  try {
    saveCourses(courses);
    return res.json(updatedCourse);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save updated course data' });
  }
});

// DELETE /api/courses/:id
// Delete a course
app.delete('/api/courses/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid course id' });
  }

  const index = courses.findIndex((c) => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Course not found' });
  }

  // Remove the course
  courses.splice(index, 1);

  try {
    saveCourses(courses);
    // 204 No Content on successful deletion
    return res.status(204).send();
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete course' });
  }
});

// Optional: simple root route to indicate server is running
app.get('/', (req, res) => {
  res.send('Courses API is running. Use /api/courses endpoints.');
});

// -------------------- Server startup --------------------

const PORT = 5005;

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  // Ensure the data file exists on startup
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify([]), 'utf8');
      console.log('Created courses.json with an empty array');
    }
  } catch (err) {
    console.error('Error initializing data file:', err);
  }
});