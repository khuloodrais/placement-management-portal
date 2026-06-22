(function() {
            // Retrieve actual DB user from sessionStorage
            const user = JSON.parse(sessionStorage.getItem('currentUser'));
            if (!user || user.role !== 'student') {
                window.location.href = 'index.html'; // Force redirect securely
                return;
            }

            const firstName = user.name.split(' ')[0];
            $('#studentNameDisplay').text(firstName);
            $('#studentAvatarDisplay').attr('src', 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user.name) + '&background=4f46e5&color=fff&bold=true');

            // View Toggling logic
            $('#nav-opportunities').on('click', function(e) {
                e.preventDefault();
                $('.sidebar-link').removeClass('active');
                $(this).addClass('active');
                $('#applicationsContainer').hide();
                $('#jobGridContainer').fadeIn();
            });

            $('#nav-applications').on('click', function(e) {
                e.preventDefault();
                $('.sidebar-link').removeClass('active');
                $(this).addClass('active');
                $('#jobGridContainer').hide();
                $('#applicationsContainer').fadeIn();
                loadApplicationsHistory(); // Dynamically load table
            });

            let appliedJobIds = []; // Global tracker cache

            function loadOpportunities() {
                // Fetch applications first to determine button state correctly
                fetch(`http://localhost:3000/api/user/applications?student_id=${user.id}`)
                .then(res => res.json())
                .then(appData => {
                    if (appData.success) {
                        appliedJobIds = appData.data.map(app => app.job_id); // sync IDs
                    }
                    return fetch('http://localhost:3000/api/jobs');
                })
                .then(response => response.json())
                .then(res => {
                    const container = $('#jobGridContainer');
                    if (res.success && res.data.length > 0) {
                        let html = '';
                        res.data.forEach(job => {
                            const isApplied = appliedJobIds.includes(job.id);
                            const btnHtml = isApplied ? 
                                `<button class="btn btn-success btn-sm rounded-pill px-4 fw-bold apply-btn" disabled><i class="bi bi-check-circle-fill me-1"></i>Applied</button>` :
                                `<button class="btn btn-primary btn-sm rounded-pill px-4 fw-bold apply-btn" data-job-id="${job.id}">Apply</button>`;

                            html += `
                            <div class="col-xl-4 col-md-6">
                                <div class="job-card p-4 h-100 d-flex flex-column shadow-sm">
                                    <div class="d-flex justify-content-between mb-3">
                                        <div class="bg-${job.iconColor} bg-opacity-10 rounded p-2 text-${job.iconColor} fs-5"><i class="bi bi-${job.icon}"></i></div>
                                        <span class="badge bg-${job.statusColor} bg-opacity-10 text-${job.statusColor} border border-${job.statusColor}-subtle h-100 d-flex align-items-center">${job.status}</span>
                                    </div>
                                    <h5 class="fw-bold text-dark mb-1">${job.title}</h5>
                                    <p class="text-muted small fw-medium mb-3">${job.company} • ${job.location}</p>
                                    <div class="mb-4">
                                        ${job.skills.map(s => `<span class="badge bg-secondary bg-opacity-10 text-secondary border border-secondary-subtle me-1">${s}</span>`).join('')}
                                    </div>
                                    <div class="mt-auto pt-3 border-top d-flex justify-content-between align-items-center text-sm">
                                        <span class="fw-bolder text-dark">${job.salary}</span>
                                        ${btnHtml}
                                    </div>
                                </div>
                            </div>
                            `;
                        });
                        container.html(html);

                        // Attach specific apply interaction dispatch events
                        $('.apply-btn:not([disabled])').on('click', function() {
                            const btn = $(this);
                            const jobId = btn.data('job-id');
                            btn.html('<span class="spinner-border spinner-border-sm"></span>').prop('disabled', true);
            
                            fetch('http://localhost:3000/api/jobs/apply', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ student_id: user.id, job_id: jobId })
                            })
                            .then(r => r.json())
                            .then(data => {
                                if (data.success) {
                                    btn.removeClass('btn-primary').addClass('btn-success').html('<i class="bi bi-check-circle-fill me-1"></i>Applied');
                                    appliedJobIds.push(jobId);
                                } else {
                                    btn.html('Apply').prop('disabled', false);
                                    alert(data.message || 'Failed to apply.');
                                }
                            });
                        });
                    } else {
                        container.html('<div class="col-12 text-center py-5 text-muted fw-bold">No opportunities available at this time.</div>');
                    }
                })
                .catch(err => {
                    console.error('Failed to load opportunities:', err);
                    $('#jobGridContainer').html('<div class="col-12 text-center py-5 text-danger fw-bold">Error loading opportunities. Check browser console!</div>');
                });
            }

            function loadApplicationsHistory() {
                const tbody = $('#applicationsTableBody');
                fetch(`http://localhost:3000/api/user/applications?student_id=${user.id}`)
                .then(res => res.json())
                .then(data => {
                    if (data.success && data.data.length > 0) {
                        let html = '';
                        data.data.forEach(app => {
                            html += `
                                <tr>
                                    <td class="ps-4">
                                        <div class="d-flex align-items-center">
                                            <div class="bg-${app.iconColor} bg-opacity-10 rounded d-flex align-items-center justify-content-center me-3 text-${app.iconColor}" style="width: 45px; height: 45px;">
                                                <i class="bi bi-${app.icon} fs-5"></i>
                                            </div>
                                            <div>
                                                <div class="fw-bold text-dark">${app.title}</div>
                                                <div class="small text-muted fw-medium">${app.company}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="text-muted fw-medium">${app.location}</td>
                                    <td><span class="badge bg-${app.statusClass} bg-opacity-10 text-${app.statusClass} border border-${app.statusClass} px-3 py-2 rounded-pill fw-bold">${app.status}</span></td>
                                    <td class="text-end pe-4">
                                        <button class="btn btn-outline-dark btn-sm rounded-pill font-monospace px-4 fw-bold">Withdraw</button>
                                    </td>
                                </tr>
                            `;
                        });
                        tbody.html(html);
                    } else {
                        tbody.html(`<tr><td colspan="4" class="text-center py-5 text-muted fw-bold">You haven't applied to any opportunities yet!</td></tr>`);
                    }
                });
            }

            // Begin initialization payload loading procedures
            loadOpportunities();
        });
    )()