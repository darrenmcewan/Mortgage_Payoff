(function () {
  "use strict";

  const form = document.getElementById("calculator-form");
  const resultsSection = document.getElementById("results");

  // --- Validation ---

  function validateInputs() {
    let valid = true;

    const fields = [
      { id: "loan-amount", label: "Loan amount", minExclusive: 0 },
      { id: "interest-rate", label: "Interest rate", minExclusive: 0 },
      { id: "loan-term", label: "Loan term", minExclusive: 0 },
      { id: "extra-payment", label: "Extra payment", minExclusive: -1 }, // 0 is OK
    ];

    fields.forEach(function (field) {
      const input = document.getElementById(field.id);
      const errorEl = document.getElementById(field.id + "-error");
      const value = input.value.trim();

      input.classList.remove("invalid");
      errorEl.textContent = "";

      if (value === "") {
        if (field.id === "extra-payment") {
          input.value = "0";
          return;
        }
        input.classList.add("invalid");
        errorEl.textContent = field.label + " is required.";
        valid = false;
        return;
      }

      const num = parseFloat(value);
      if (isNaN(num) || num <= field.minExclusive) {
        input.classList.add("invalid");
        if (field.id === "extra-payment") {
          errorEl.textContent = field.label + " must be zero or positive.";
        } else {
          errorEl.textContent = field.label + " must be a positive number.";
        }
        valid = false;
      }
    });

    return valid;
  }

  // --- Amortization calculations ---

  function calcMonthlyPayment(principal, monthlyRate, numPayments) {
    if (monthlyRate === 0) return principal / numPayments;
    var factor = Math.pow(1 + monthlyRate, numPayments);
    return principal * (monthlyRate * factor) / (factor - 1);
  }

  function computeStandardSchedule(principal, monthlyRate, numPayments) {
    var payment = calcMonthlyPayment(principal, monthlyRate, numPayments);
    var balance = principal;
    var totalInterest = 0;
    var schedule = [];

    for (var i = 1; i <= numPayments && balance > 0.005; i++) {
      var interestPortion = balance * monthlyRate;
      var principalPortion = payment - interestPortion;

      // Last payment adjustment
      if (principalPortion > balance) {
        principalPortion = balance;
        payment = principalPortion + interestPortion;
      }

      balance -= principalPortion;
      if (balance < 0) balance = 0;
      totalInterest += interestPortion;

      schedule.push({
        month: i,
        payment: payment,
        principal: principalPortion,
        interest: interestPortion,
        extra: 0,
        balance: balance,
      });
    }

    return { schedule: schedule, totalInterest: totalInterest, months: schedule.length, monthlyPayment: calcMonthlyPayment(principal, monthlyRate, numPayments) };
  }

  function computeAcceleratedSchedule(principal, monthlyRate, numPayments, extraPayment) {
    var basePayment = calcMonthlyPayment(principal, monthlyRate, numPayments);
    var balance = principal;
    var totalInterest = 0;
    var schedule = [];

    for (var i = 1; balance > 0.005; i++) {
      var interestPortion = balance * monthlyRate;
      var principalPortion = basePayment - interestPortion;
      var extra = extraPayment;

      // Cap total principal reduction to remaining balance
      if (principalPortion + extra > balance) {
        var totalPrincipal = balance;
        extra = Math.max(0, totalPrincipal - principalPortion);
        if (principalPortion > balance) {
          principalPortion = balance;
          extra = 0;
        }
      }

      balance -= (principalPortion + extra);
      if (balance < 0) balance = 0;
      totalInterest += interestPortion;

      var actualPayment = principalPortion + interestPortion + extra;

      schedule.push({
        month: i,
        payment: actualPayment,
        principal: principalPortion,
        interest: interestPortion,
        extra: extra,
        balance: balance,
      });
    }

    return { schedule: schedule, totalInterest: totalInterest, months: schedule.length, monthlyPayment: basePayment };
  }

  // --- Display ---

  function formatCurrency(value) {
    return "$" + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function renderSummary(standard, accelerated) {
    document.getElementById("standard-payment").textContent = formatCurrency(standard.monthlyPayment);
    document.getElementById("standard-interest").textContent = formatCurrency(standard.totalInterest);
    document.getElementById("accelerated-interest").textContent = formatCurrency(accelerated.totalInterest);
    document.getElementById("interest-saved").textContent = formatCurrency(standard.totalInterest - accelerated.totalInterest);
    document.getElementById("months-saved").textContent = (standard.months - accelerated.months) + " months";
    document.getElementById("accelerated-term").textContent = Math.floor(accelerated.months / 12) + " yr " + (accelerated.months % 12) + " mo";
  }

  function renderTable(tableId, schedule) {
    var tbody = document.querySelector("#" + tableId + " tbody");
    tbody.innerHTML = "";

    schedule.forEach(function (row) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + row.month + "</td>" +
        "<td>" + formatCurrency(row.payment) + "</td>" +
        "<td>" + formatCurrency(row.principal) + "</td>" +
        "<td>" + formatCurrency(row.interest) + "</td>" +
        "<td>" + formatCurrency(row.extra) + "</td>" +
        "<td>" + formatCurrency(row.balance) + "</td>";
      tbody.appendChild(tr);
    });
  }

  // --- Tabs ---

  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".tab-btn").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");

      var target = btn.getAttribute("data-tab");
      document.querySelectorAll(".amortization-table").forEach(function (t) { t.classList.add("hidden"); });
      document.getElementById(target).classList.remove("hidden");
    });
  });

  // --- Form submit ---

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    if (!validateInputs()) return;

    var principal = parseFloat(document.getElementById("loan-amount").value);
    var annualRate = parseFloat(document.getElementById("interest-rate").value);
    var termYears = parseInt(document.getElementById("loan-term").value, 10);
    var extraPayment = parseFloat(document.getElementById("extra-payment").value) || 0;

    var monthlyRate = annualRate / 100 / 12;
    var numPayments = termYears * 12;

    var standard = computeStandardSchedule(principal, monthlyRate, numPayments);
    var accelerated = computeAcceleratedSchedule(principal, monthlyRate, numPayments, extraPayment);

    renderSummary(standard, accelerated);
    renderTable("standard-table", standard.schedule);
    renderTable("accelerated-table", accelerated.schedule);

    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth" });
  });
})();
