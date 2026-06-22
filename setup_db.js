const mysql = require('mysql2/promise');

async function setupDatabase() {
    try {
        console.log("Connecting to MySQL...");
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: ''
        });

        console.log("Creating database 'placement_portal' if not exists...");
        await connection.query("CREATE DATABASE IF NOT EXISTS placement_portal;");
        await connection.query("USE placement_portal;");

        console.log("Creating tables...");
        await connection.query(`
            CREATE TABLE IF NOT EXISTS users (
                id VARCHAR(50) PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                email VARCHAR(100) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                role ENUM('student', 'company') NOT NULL
            );
        `);

        await connection.query(`
            CREATE TABLE IF NOT EXISTS jobs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(100) NOT NULL,
                company VARCHAR(100) NOT NULL,
                location VARCHAR(100) NOT NULL,
                salary VARCHAR(50) NOT NULL,
                description TEXT,
                eligibility TEXT,
                courses VARCHAR(255),
                selection_process TEXT,
                icon VARCHAR(50),
                iconColor VARCHAR(50),
                status VARCHAR(50),
                statusColor VARCHAR(50)
            );
        `);

        await connection.query(`
            CREATE TABLE IF NOT EXISTS job_skills (
                id INT AUTO_INCREMENT PRIMARY KEY,
                job_id INT NOT NULL,
                skill VARCHAR(50) NOT NULL,
                FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
            );
        `);

        await connection.query(`
            CREATE TABLE IF NOT EXISTS applications (
                id INT AUTO_INCREMENT PRIMARY KEY,
                student_id VARCHAR(50) NOT NULL,
                job_id INT NOT NULL,
                match_percentage INT NOT NULL,
                status VARCHAR(50) DEFAULT 'Under Review',
                statusClass VARCHAR(50) DEFAULT 'warning',
                applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
                UNIQUE KEY unique_application (student_id, job_id)
            );
        `);

        console.log("Clearing old data for a fresh seed...");
        await connection.query("DROP TABLE IF EXISTS applicants"); // Drop the old dummy table if it exists
        await connection.query("DELETE FROM applications");
        await connection.query("DELETE FROM job_skills");
        await connection.query("DELETE FROM jobs");
        await connection.query("DELETE FROM users");

        console.log("Inserting mock data...");
        // Students & Company (Passwords would be hashed in real life)
        await connection.query(`
            INSERT INTO users (id, name, email, password, role) VALUES 
            ('STU12345', 'Sneha Student', 'test@geu.ac.in', 'password123', 'student'),
            ('COMP987', 'Tech Giant Inc.', 'hr@company.com', 'password123', 'company')
        `);

        // Insert jobs
        const [job1] = await connection.query(`INSERT INTO jobs (title, company, location, salary, icon, iconColor, status, statusColor) VALUES ('Software Engineer', 'Tech Innovators Inc.', 'Remote', '12 LPA - 15 LPA', 'google', 'primary', 'Open', 'success')`);
        const [job2] = await connection.query(`INSERT INTO jobs (title, company, location, salary, icon, iconColor, status, statusColor) VALUES ('Frontend Developer', 'Global Systems Ltd.', 'Mumbai', '8 LPA - 12 LPA', 'apple', 'dark', 'Open', 'success')`);
        const [job3] = await connection.query(`INSERT INTO jobs (title, company, location, salary, icon, iconColor, status, statusColor) VALUES ('Data Scientist', 'DataSync Corp.', 'Delhi', '15 LPA - 20 LPA', 'meta', 'info', 'Closing Soon', 'warning')`);

        // Insert Skills
        await connection.query(`INSERT INTO job_skills (job_id, skill) VALUES (?, 'React'), (?, 'Node.js')`, [job1.insertId, job1.insertId]);
        await connection.query(`INSERT INTO job_skills (job_id, skill) VALUES (?, 'Vue.js'), (?, 'TypeScript')`, [job2.insertId, job2.insertId]);
        await connection.query(`INSERT INTO job_skills (job_id, skill) VALUES (?, 'Python'), (?, 'SQL')`, [job3.insertId, job3.insertId]);

        // Insert Applicants (Mapping dummy student to the first job)
        await connection.query(`
            INSERT INTO applications (student_id, job_id, match_percentage, status, statusClass) VALUES
            ('STU12345', ?, 98, 'Under Review', 'warning')
        `, [job1.insertId]);

        console.log("Database setup successfully completed!");
        process.exit(0);
    } catch (err) {
        console.error("Failed to setup database:", err.message);
        process.exit(1);
    }
}
setupDatabase();
