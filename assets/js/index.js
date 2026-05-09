const app = {
    clients: [],
    logs: [],
    currentTheme: 'light',

    init: () => {
        app.loadData();
        app.setupTheme();
        app.setupEvents();
        
        // Initial render
        app.renderDashboard();
        app.renderClients();
        app.renderDistribution();
    },

    loadData: () => {
        app.clients = JSON.parse(localStorage.getItem('tt_clients') || '[]');
        app.logs = JSON.parse(localStorage.getItem('tt_logs') || '[]');
    },

    saveData: () => {
        localStorage.setItem('tt_clients', JSON.stringify(app.clients));
        localStorage.setItem('tt_logs', JSON.stringify(app.logs));
    },

    setupTheme: () => {
        app.currentTheme = localStorage.getItem('tt_theme') || 
            (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        
        app.applyTheme(app.currentTheme);

        $('#theme-toggle-btn').on('click', () => {
            app.currentTheme = app.currentTheme === 'light' ? 'dark' : 'light';
            app.applyTheme(app.currentTheme);
            localStorage.setItem('tt_theme', app.currentTheme);
        });
    },

    applyTheme: (theme) => {
        $('html').attr('data-theme', theme);
        const icon = theme === 'dark' ? 'fa-sun' : 'fa-moon';
        $('#theme-toggle-btn').html(`<i class="fa-solid ${icon}"></i>`);
    },

    setupEvents: () => {
        // Navigation
        $('.bottom-nav .nav-item').on('click', function() {
            const target = $(this).data('target');
            app.navigate(target);
        });

        // Toggle Cash Input visibility based on Action selected
        $('input[name="log-action"]').on('change', function() {
            if ($(this).val() === 'returned_cash') {
                $('#cash-value-container').removeClass('d-none');
                $('#log-cash').attr('required', true);
            } else {
                $('#cash-value-container').addClass('d-none');
                $('#log-cash').removeAttr('required').val('');
            }
        });

        // Save Client
        $('#client-form').on('submit', function(e) {
            e.preventDefault();
            const id = $('#client-id').val() || Date.now().toString();
            const name = $('#client-name').val();
            const phone = $('#client-phone').val();

            const existingIndex = app.clients.findIndex(c => c.id === id);
            if (existingIndex > -1) {
                app.clients[existingIndex].name = name;
                app.clients[existingIndex].phone = phone;
            } else {
                app.clients.push({ id, name, phone, createdAt: new Date().toISOString() });
            }

            app.saveData();
            $('#clientModal').modal('hide');
            this.reset();
            $('#client-id').val('');
            
            app.renderClients();
            app.renderDashboard();
            app.renderDistribution();
        });

        // Save Log
        $('#log-form').on('submit', function(e) {
            e.preventDefault();
            const clientId = $('#log-client-id').val();
            if (!clientId) {
                alert('Please select a client from the list above.');
                return;
            }
            const action = $('input[name="log-action"]:checked').val();
            const amount = parseInt($('#log-amount').val());
            const cashValue = action === 'returned_cash' ? parseFloat($('#log-cash').val()) : 0;

            app.logs.push({
                id: Date.now().toString(),
                clientId,
                action,
                amount,
                cashValue,
                date: new Date().toISOString()
            });

            app.saveData();
            $('#logModal').modal('hide');
            this.reset();
            $('#action-given').prop('checked', true).trigger('change');
            
            app.renderDashboard();
            app.renderDistribution();
        });

        // Client Search
        $('#client-search').on('input', function() {
            const term = $(this).val().toLowerCase();
            if (term) {
                $('.client-card-wrapper').each(function() {
                    const text = $(this).text().toLowerCase();
                    $(this).toggle(text.includes(term));
                });
            } else {
                $('.client-card-wrapper').show();
            }
        });

        // Filter Distribution by Client
        $('#filter-client-select').on('change', function() {
            app.renderDistributionLogs($(this).val());
        });

        // Custom Option Click Handlers for Filter
        $(document).on('click', '#filter-client-list .custom-option', function() {
            $('#filter-client-list .custom-option').removeClass('active');
            $(this).addClass('active');
            $('#filter-client-select').val($(this).data('value')).trigger('change');
        });

        // Custom Option Click Handlers for Log Modal
        $(document).on('click', '#log-client-list .custom-option', function() {
            $('#log-client-list .custom-option').removeClass('active');
            $(this).addClass('active');
            $('#log-client-id').val($(this).data('value'));
        });

        // Main View Filter Client Search
        $('#filter-client-search').on('input', function() {
            const term = $(this).val().toLowerCase();
            $('#filter-client-list .custom-option').each(function() {
                if ($(this).data('value') === 'all') return;
                const text = $(this).text().toLowerCase();
                $(this).toggle(text.includes(term));
            });
        });

        // Log Client Modal Search
        $('#log-client-search').on('input', function() {
            const term = $(this).val().toLowerCase();
            $('#log-client-list .custom-option').each(function() {
                const text = $(this).text().toLowerCase();
                $(this).toggle(text.includes(term));
            });
        });
    },

    navigate: (viewId) => {
        $('.app-view').addClass('d-none').removeClass('active');
        $(`#${viewId}`).removeClass('d-none').addClass('active');

        $('.bottom-nav .nav-item').removeClass('active');
        $(`.bottom-nav .nav-item[data-target="${viewId}"]`).addClass('active');
    },

    // --- Computed Helpers ---
    getClientBalance: (clientId) => {
        let balance = 0;
        const clientLogs = app.logs.filter(l => l.clientId === clientId);
        clientLogs.forEach(log => {
            if (log.action === 'given') balance += log.amount;
            else if (log.action === 'returned_token' || log.action === 'returned_cash') balance -= log.amount;
        });
        return balance;
    },

    getTotalCashCollected: () => {
        return app.logs.reduce((sum, log) => {
            return sum + (log.action === 'returned_cash' ? log.cashValue : 0);
        }, 0);
    },

    getTotalOutstanding: () => {
        return app.clients.reduce((sum, client) => sum + app.getClientBalance(client.id), 0);
    },

    formatDate: (dateString) => {
        const d = new Date(dateString);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' });
    },

    // --- Renderers ---
    renderDashboard: () => {
        $('#dash-outstanding').text(app.getTotalOutstanding().toLocaleString());
        $('#dash-cash').text('₱' + app.getTotalCashCollected().toLocaleString(undefined, {minimumFractionDigits: 2}));

        const $recentList = $('#dash-recent-logs');
        $recentList.empty();

        const recentLogs = [...app.logs].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
        
        if (recentLogs.length === 0) {
            $recentList.append('<li class="list-group-item bg-transparent text-center text-muted py-4 border-0">No recent activity</li>');
            return;
        }

        recentLogs.forEach(log => {
            const client = app.clients.find(c => c.id === log.clientId);
            const clientName = client ? client.name : 'Unknown Client';
            let actionText, icon, colorClass, sign;

            if (log.action === 'given') {
                actionText = 'Given'; icon = 'fa-arrow-right'; colorClass = 'text-primary'; sign = '+';
            } else if (log.action === 'returned_token') {
                actionText = 'Returned (Token)'; icon = 'fa-arrow-left'; colorClass = 'text-success'; sign = '-';
            } else {
                actionText = `Returned (Cash: ₱${log.cashValue.toLocaleString()})`; icon = 'fa-money-bill'; colorClass = 'text-success'; sign = '-';
            }

            $recentList.append(`
                <li class="list-group-item bg-transparent border-color d-flex justify-content-between align-items-center py-3 px-4 border-bottom">
                    <div class="d-flex align-items-center gap-3">
                        <div class="bg-light rounded-circle d-flex align-items-center justify-content-center ${colorClass}" style="width: 40px; height: 40px;">
                            <i class="fa-solid ${icon}"></i>
                        </div>
                        <div>
                            <h6 class="mb-0 fw-bold">${clientName}</h6>
                            <small class="text-secondary">${actionText} • ${app.formatDate(log.date)}</small>
                        </div>
                    </div>
                    <div class="fw-bold ${colorClass}">${sign}${log.amount}</div>
                </li>
            `);
        });
    },

    renderClients: () => {
        const $container = $('#client-list-container');
        $container.empty();
        $('#clients-count').text(`${app.clients.length} total clients`);

        // Populate Select Dropdowns
        const $logList = $('#log-client-list');
        const $filterList = $('#filter-client-list');
        $logList.empty();
        $filterList.html('<div class="custom-option active" data-value="all">All Clients</div>');

        if (app.clients.length === 0) {
            $container.append('<div class="text-center text-muted py-5"><i class="fa-solid fa-users fa-3x mb-3 opacity-50"></i><p>No clients found.</p></div>');
            return;
        }

        app.clients.forEach(client => {
            const balance = app.getClientBalance(client.id);
            const initial = client.name.charAt(0).toUpperCase();

            // Append to DOM
            $container.append(`
                <div class="card luxury-glass client-card-wrapper border-0 mb-2">
                    <div class="card-body p-3 d-flex justify-content-between align-items-center client-card" onclick="app.editClient('${client.id}')">
                        <div class="d-flex align-items-center gap-3">
                            <div class="avatar-circle bg-primary text-white">${initial}</div>
                            <div>
                                <h6 class="mb-0 fw-bold">${client.name}</h6>
                                <small class="text-secondary"><i class="fa-solid fa-phone me-1"></i>${client.phone || 'N/A'}</small>
                            </div>
                        </div>
                        <div class="text-end">
                            <small class="text-secondary d-block">Outstanding</small>
                            <span class="fw-bold fs-5 ${balance > 0 ? 'text-primary' : 'text-success'}">${balance}</span>
                        </div>
                    </div>
                </div>
            `);

            // Populate Dropdowns
            $logList.append(`<div class="custom-option" data-value="${client.id}"><span>${client.name}</span> <span class="badge ${balance > 0 ? 'bg-warning text-dark' : 'bg-success'} rounded-pill">Bal: ${balance}</span></div>`);
            $filterList.append(`<div class="custom-option" data-value="${client.id}">${client.name}</div>`);
        });
    },

    renderDistribution: () => {
        app.renderDistributionLogs($('#filter-client-select').val() || 'all');
    },

    renderDistributionLogs: (filterClientId) => {
        const $container = $('#distribution-list-container');
        $container.empty();

        let filteredLogs = app.logs;
        if (filterClientId !== 'all') {
            filteredLogs = app.logs.filter(l => l.clientId === filterClientId);
        }

        // Group logs by client
        const clientsWithLogs = [...new Set(filteredLogs.map(l => l.clientId))];

        if (clientsWithLogs.length === 0) {
            $container.append('<div class="text-center text-muted py-5"><i class="fa-solid fa-folder-open fa-3x mb-3 opacity-50"></i><p>No distribution logs.</p></div>');
            return;
        }

        clientsWithLogs.forEach(clientId => {
            const client = app.clients.find(c => c.id === clientId);
            if (!client) return;

            const clientLogs = filteredLogs.filter(l => l.clientId === clientId).sort((a, b) => new Date(b.date) - new Date(a.date));
            const balance = app.getClientBalance(clientId);
            const isRendered = balance === 0; // Computed Rendered Logic
            
            let html = `
                <div class="card luxury-glass border-0 mb-4">
                    <div class="card-header bg-transparent border-bottom-0 pt-4 pb-2 px-4 d-flex justify-content-between align-items-center">
                        <h6 class="fw-bold mb-0">${client.name}</h6>
                        <div>
                            <span class="badge ${isRendered ? 'badge-rendered' : 'badge-unrendered'} rounded-pill px-3 py-2">
                                ${isRendered ? '<i class="fa-solid fa-check me-1"></i> Rendered' : 'Balance: ' + balance}
                            </span>
                        </div>
                    </div>
                    <div class="card-body p-0">
                        <div class="table-responsive">
                            <table class="table table-borderless table-hover mb-0 align-middle">
                                <thead class="text-secondary small border-bottom border-color">
                                    <tr>
                                        <th class="ps-4">Date</th>
                                        <th>Action</th>
                                        <th class="text-end pe-4">Tokens</th>
                                    </tr>
                                </thead>
                                <tbody>
            `;

            clientLogs.forEach(log => {
                let actionBadge, sign, colorClass;

                if (log.action === 'given') {
                    actionBadge = `<span class="badge bg-primary-soft text-primary"><i class="fa-solid fa-arrow-right me-1"></i> Given</span>`;
                    sign = '+'; colorClass = 'text-primary';
                } else if (log.action === 'returned_token') {
                    actionBadge = `<span class="badge bg-success-soft text-success"><i class="fa-solid fa-arrow-left me-1"></i> Return</span>`;
                    sign = '-'; colorClass = 'text-success';
                } else {
                    actionBadge = `<span class="badge bg-success-soft text-success"><i class="fa-solid fa-money-bill me-1"></i> Paid ₱${log.cashValue.toLocaleString()}</span>`;
                    sign = '-'; colorClass = 'text-success';
                }

                html += `
                    <tr>
                        <td class="ps-4 text-secondary small">${app.formatDate(log.date)}</td>
                        <td>${actionBadge}</td>
                        <td class="text-end pe-4 fw-bold ${colorClass}">${sign}${log.amount}</td>
                    </tr>
                `;
            });

            html += `
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;

            $container.append(html);
        });
    },

    editClient: (id) => {
        const client = app.clients.find(c => c.id === id);
        if (client) {
            $('#client-id').val(client.id);
            $('#client-name').val(client.name);
            $('#client-phone').val(client.phone);
            $('#clientModalTitle').text('Edit Client');
            $('#clientModal').modal('show');
        }
    }
};

$(document).ready(() => {
    app.init();
    
    // Reset Add Client modal title when creating new
    $('#clientModal').on('hidden.bs.modal', function () {
        $('#client-form')[0].reset();
        $('#client-id').val('');
        $('#clientModalTitle').text('Add Client');
    });
});
