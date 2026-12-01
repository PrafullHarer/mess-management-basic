// js/auth.js
/*
  Client-Side Authentication
  Supports both Admin login (via credentials.js) and Student login (via registered mobile number).
*/

const AUTH_KEY = 'mess_manager_auth_token';
const ROLE_KEY = 'mess_manager_auth_role';
const STUDENT_MOBILE_KEY = 'mess_manager_student_mobile';

function getExpectedHash() {
    const creds = window.APP_CREDENTIALS || {};
    const u = (creds.adminUser || 'admin').trim();
    const p = (creds.adminPass || 'admin123').trim();
    return btoa(u + ':' + p);
}

function normalizePhone(val) {
    const digits = String(val || '').replace(/[^\d]/g, '');
    return digits.length >= 10 ? digits.slice(-10) : digits;
}

function getAuthRole() {
    const role = localStorage.getItem(ROLE_KEY);
    if (role === 'student' && localStorage.getItem(STUDENT_MOBILE_KEY)) {
        return 'student';
    }
    const token = localStorage.getItem(AUTH_KEY);
    const validToken = 'valid_' + getExpectedHash();
    if (token === validToken || token === 'valid_session') {
        return 'admin';
    }
    return null;
}

function getStudentMobile() {
    return localStorage.getItem(STUDENT_MOBILE_KEY) || '';
}

function updateAppBranding() {
    const creds = window.APP_CREDENTIALS || {};
    const name = creds.messName || 'Mess Manager';
    const tagline = creds.tagline || 'Student Mess & Attendance Management';

    const authTitle = document.getElementById('authScreenTitle');
    if (authTitle) authTitle.textContent = name;

    const authTagline = document.getElementById('authScreenTagline');
    if (authTagline) authTagline.textContent = tagline;

    const headerTitle = document.getElementById('headerAppName');
    if (headerTitle) headerTitle.textContent = name;

    document.title = name;
}

function togglePasswordVisibility() {
    const passInput = document.getElementById('authPass');
    if (!passInput) return;
    passInput.type = passInput.type === 'password' ? 'text' : 'password';
}

function showAuthError(msg) {
    const el = document.getElementById('authErrorMsg');
    if (el) {
        el.textContent = msg;
        el.style.display = 'block';
    }
    if (typeof showToast === 'function') {
        showToast(msg, 'error');
    }
}

function clearAuthError() {
    const el = document.getElementById('authErrorMsg');
    if (el) {
        el.textContent = '';
        el.style.display = 'none';
    }
}

function switchAuthMode(mode) {
    clearAuthError();
    const isStudent = mode === 'student';
    const studentForm = document.getElementById('studentAuthForm');
    const adminForm = document.getElementById('adminAuthForm');
    const tabStudent = document.getElementById('roleTabStudent');
    const tabAdmin = document.getElementById('roleTabAdmin');

    if (studentForm) studentForm.style.display = isStudent ? 'block' : 'none';
    if (adminForm) adminForm.style.display = isStudent ? 'none' : 'block';
    if (tabStudent) tabStudent.classList.toggle('active', isStudent);
    if (tabAdmin) tabAdmin.classList.toggle('active', !isStudent);
}

function checkAuth() {
    updateAppBranding();
    const authScreen = document.getElementById('authScreen');
    const role = getAuthRole();

    if (role === 'student') {
        document.body.classList.add('student-mode');
        if (authScreen) authScreen.style.display = 'none';
    } else if (role === 'admin') {
        document.body.classList.remove('student-mode');
        if (authScreen) authScreen.style.display = 'none';
    } else {
        document.body.classList.remove('student-mode');
        if (authScreen) authScreen.style.display = 'flex';
    }
}

function submitAuth() {
    clearAuthError();
    const u = document.getElementById('authUser').value.trim();
    const p = document.getElementById('authPass').value.trim();
    if (!u || !p) {
        showAuthError('Please enter both User ID and Password');
        return;
    }

    let hash = '';
    try {
        hash = btoa(u + ':' + p);
    } catch {
        showAuthError('Invalid characters in credentials');
        return;
    }
    const expectedHash = getExpectedHash();

    if (hash === expectedHash) {
        localStorage.setItem(AUTH_KEY, 'valid_' + expectedHash);
        localStorage.setItem(ROLE_KEY, 'admin');
        localStorage.removeItem(STUDENT_MOBILE_KEY);
        const authScreen = document.getElementById('authScreen');
        if (authScreen) authScreen.style.display = 'none';
        if (typeof showToast === 'function') showToast('Login successful', 'success');
        window.location.reload();
    } else {
        showAuthError('Invalid Username or Password');
    }
}

async function submitStudentAuth() {
    clearAuthError();
    const input = document.getElementById('studentAuthMobile');
    const btn = document.getElementById('studentAuthBtn');
    const normalized = normalizePhone(input ? input.value : '');

    if (normalized.length < 10) {
        showAuthError('Please enter a valid 10-digit mobile number');
        return;
    }

    const origText = btn ? btn.textContent : 'View My Mess Details';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Checking...';
    }

    try {
        const result = await findStudentRecordsByMobile(normalized);
        const totalFound = (result.boysMatches ? result.boysMatches.length : 0) +
            (result.girlsMatches ? result.girlsMatches.length : 0);

        if (totalFound === 0) {
            showAuthError('No mess record found for this mobile number');
            return;
        }

        localStorage.setItem(ROLE_KEY, 'student');
        localStorage.setItem(STUDENT_MOBILE_KEY, normalized);
        localStorage.removeItem(AUTH_KEY);
        document.body.classList.add('student-mode');

        const authScreen = document.getElementById('authScreen');
        if (authScreen) authScreen.style.display = 'none';

        if (typeof showToast === 'function') showToast('Welcome back!', 'success');
        if (typeof initStudentPortal === 'function') {
            await initStudentPortal();
        } else {
            window.location.reload();
        }
    } catch (err) {
        showAuthError('Could not verify mobile: ' + err.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = origText;
        }
    }
}

function handleAuthKeypress(e) {
    if (e.key === 'Enter') {
        submitAuth();
    }
}

function handleStudentAuthKeypress(e) {
    if (e.key === 'Enter') {
        submitStudentAuth();
    }
}

function logout() {
    const doLogout = () => {
        localStorage.removeItem(AUTH_KEY);
        localStorage.removeItem(ROLE_KEY);
        localStorage.removeItem(STUDENT_MOBILE_KEY);
        window.location.reload();
    };

    if (typeof openConfirmModal === 'function') {
        openConfirmModal('Are you sure you want to log out?', doLogout);
    } else if (window.confirm('Are you sure you want to log out?')) {
        doLogout();
    }
}

// Ensure branding is updated once DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updateAppBranding);
} else {
    updateAppBranding();
}

// Run immediately on script load to prevent flashing
checkAuth();
