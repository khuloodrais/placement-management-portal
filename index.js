const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files from the frontend
app.use(express.static(path.join(__dirname, 'placement-portal')));

// DB Auth endpionts
app.post('/api/auth/student-login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const [rows] = await db.query('SELECT * FROM users WHERE email = ? AND password = ? AND role = "student"', [email, password]);
        if (rows.length > 0) {
            return res.json({ success: true, message: 'Authentication successful', user: rows[0] });
        }
        return res.status(401).json({ success: false, message: 'Invalid credentials. Please verify your email and password.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

app.post('/api/auth/signup', async (req, res) => {
    try {
        const { id, name, email, password } = req.body;
        
        // Basic backend validation
        if (!id || !name || !email || !password) {
            return res.status(400).json({ success: false, message: 'All fields are required.' });
        }

        // Check if email or ID already exists
        const [existing] = await db.query('SELECT * FROM users WHERE email = ? OR id = ?', [email.toLowerCase(), id]);
        if (existing.length > 0) {
            return res.status(400).json({ success: false, message: 'User with this Email or Student ID already exists!' });
        }

        // Insert new student user
        await db.query('INSERT INTO users (id, name, email, password, role) VALUES (?, ?, ?, ?, "student")', [id, name, email.toLowerCase(), password]);
        
        return res.json({ success: true, message: 'Student account created successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error creating account' });
    }
});

app.post('/api/auth/company-signup', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        if (!name || !email || !password) {
            return res.status(400).json({ success: false, message: 'All fields are required.' });
        }

        const [existing] = await db.query('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
        if (existing.length > 0) {
            return res.status(400).json({ success: false, message: 'Corporate Workspace with this Email already exists!' });
        }

        // Generate simple ID for company (e.g. COMP-12345)
        const id = 'COMP-' + Math.floor(10000 + Math.random() * 90000);

        await db.query('INSERT INTO users (id, name, email, password, role) VALUES (?, ?, ?, ?, "company")', [id, name, email.toLowerCase(), password]);
        
        return res.json({ success: true, message: 'Corporate Workspace created successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error creating workspace' });
    }
});

app.post('/api/auth/company-login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const [rows] = await db.query('SELECT * FROM users WHERE email = ? AND password = ? AND role = "company"', [email, password]);
        if (rows.length > 0) {
            return res.json({ success: true, message: 'Welcome to the Corporate Workspace', user: rows[0] });
        }
        return res.status(401).json({ success: false, message: 'Invalid corporate credentials.' });
    } catch(err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// Dynamic Jobs endpoint
app.get('/api/jobs', async (req, res) => {
    try {
        const [jobs] = await db.query('SELECT * FROM jobs');
        res.json({ success: true, count: jobs.length, data: jobs });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// Company Post Job endpoint
app.post('/api/jobs', async (req, res) => {
    try {
        const { title, company, location, salary, description, eligibility, courses, selection_process, icon, iconColor } = req.body;
        if (!title || !company || !location) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        
        // Insert Job
        const [jobResult] = await db.query(
            'INSERT INTO jobs (title, company, location, salary, description, eligibility, courses, selection_process, icon, iconColor, status, statusColor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "Open", "success")',
            [title, company, location, salary || 'Negotiable', description || '', eligibility || '', courses || '', selection_process || '', icon || 'briefcase', iconColor || 'primary']
        );
        const newJobId = jobResult.insertId;
        
        res.json({ success: true, message: 'Job successfully created!', job_id: newJobId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error posting job' });
    }
});

// Update Job endpoint
app.put('/api/jobs/:id', async (req, res) => {
    try {
        const jobId = req.params.id;
        const { title, location, salary, description, eligibility, courses, selection_process } = req.body;
        if (!title || !location) {
            return res.status(400).json({ success: false, message: 'Title and location are required.' });
        }
        const [result] = await db.query(
            'UPDATE jobs SET title=?, location=?, salary=?, description=?, eligibility=?, courses=?, selection_process=? WHERE id=?',
            [title, location, salary || 'Negotiable', description || '', eligibility || '', courses || '', selection_process || '', jobId]
        );
        if (result.affectedRows > 0) {
            res.json({ success: true, message: 'Job updated successfully.' });
        } else {
            res.status(404).json({ success: false, message: 'Job not found.' });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error updating job.' });
    }
});

// Delete Job endpoint
app.delete('/api/jobs/:id', async (req, res) => {
    try {
        const jobId = req.params.id;
        const [result] = await db.query('DELETE FROM jobs WHERE id = ?', [jobId]);
        if (result.affectedRows > 0) {
            res.json({ success: true, message: 'Job deleted successfully.' });
        } else {
            res.status(404).json({ success: false, message: 'Job not found.' });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error deleting job.' });
    }
});

// Student's Personal Applications History endpoint
app.get('/api/user/applications', async (req, res) => {
    try {
        const student_id = req.query.student_id;
        if (!student_id) return res.status(400).json({ success: false, message: 'Missing student ID' });

        const query = `
            SELECT a.id, j.title, j.company, j.location, j.icon, j.iconColor, a.status, a.statusClass, a.job_id
            FROM applications a
            JOIN jobs j ON a.job_id = j.id
            WHERE a.student_id = ?
            ORDER BY a.applied_at DESC
        `;
        const [applications] = await db.query(query, [student_id]);
        res.json({ success: true, count: applications.length, data: applications });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error fetching applications' });
    }
});

// Apply for a job API Endpoint
app.post('/api/jobs/apply', async (req, res) => {
    try {
        const { student_id, job_id } = req.body;
        if (!student_id || !job_id) {
            return res.status(400).json({ success: false, message: 'Missing student ID or job ID' });
        }
        
        // Check if already applied
        const [existing] = await db.query('SELECT * FROM applications WHERE student_id = ? AND job_id = ?', [student_id, job_id]);
        if (existing.length > 0) {
            return res.status(400).json({ success: false, message: 'You have already filed an application for this specific role.' });
        }

        // Mock algorithmic match percentage evaluation between 60 and 99
        const mockMatch = Math.floor(Math.random() * (99 - 60 + 1)) + 60;

        await db.query('INSERT INTO applications (student_id, job_id, match_percentage) VALUES (?, ?, ?)', [student_id, job_id, mockMatch]);
        
        res.json({ success: true, message: 'Successfully applied for the role!' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error applying for job' });
    }
});

// Withdraw Application endpoint
app.delete('/api/applications/:id', async (req, res) => {
    try {
        const appId = req.params.id;
        const [result] = await db.query('DELETE FROM applications WHERE id = ?', [appId]);
        if (result.affectedRows > 0) {
            res.json({ success: true, message: 'Application withdrawn successfully.' });
        } else {
            res.status(404).json({ success: false, message: 'Application not found.' });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error withdrawing application.' });
    }
});

// Dynamic Applicants endpoint for Company Dashboard
app.get('/api/applicants', async (req, res) => {
    try {
        const company = req.query.company;
        let query = `
            SELECT 
                a.id as application_id, 
                u.name, 
                u.email, 
                j.title as role, 
                a.match_percentage as \`match\`, 
                a.status, 
                a.statusClass
            FROM applications a
            JOIN users u ON a.student_id = u.id
            JOIN jobs j ON a.job_id = j.id
        `;
        let params = [];
        if (company) {
            query += ` WHERE j.company = ? `;
            params.push(company);
        }
        query += ` ORDER BY a.match_percentage DESC `;

        const [applicants] = await db.query(query, params);
        
        let activeJobsCount = 0;
        if (company) {
            const [jobsResult] = await db.query('SELECT COUNT(*) as count FROM jobs WHERE company = ?', [company]);
            activeJobsCount = jobsResult[0].count;
        }
        
        // Add Initials logic dynamically matching original feature set
        applicants.forEach(app => {
            app.initials = app.name.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase() || 'NA';
        });

        res.json({ success: true, count: applicants.length, data: applicants, activeJobsCount });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// Fallback route for static dashboard pages if needed
app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'placement-portal', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
