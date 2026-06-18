/// <reference types="cypress" />

/**
 * UI tests for the Event Detail page — specifically the "Did Not Attend" list
 * that appears after an event ends when linked groups are present.
 *
 * Setup strategy:
 * - Use quick-create to build events, then POST /{id}/time to push the end
 *   time into the past so the Did Not Attend section is triggered.
 * - eventTypeId: 2 (Sunday School) + groupId: 1 (Angels) = the group-linked event.
 * - eventTypeId: 1 (Church Service, no group) = the no-group control event.
 * - All tests share these two events created in before().
 */
describe("Event Detail - Did Not Attend List", () => {
    let pastGroupEventId;   // past event linked to group 1; first member checked in
    let pastNoGroupEventId; // past event with no linked group

    before(() => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const pastDate = yesterday.toISOString().slice(0, 10);
        const pastStart = `${pastDate} 09:00:00`;
        const pastEnd = `${pastDate} 10:30:00`;

        // Event with group 1 linked, end time pushed to yesterday
        cy.makePrivateAdminAPICall(
            "POST",
            "/api/events/quick-create",
            { eventTypeId: 2, groupId: 1 },
            200,
        ).then((resp) => {
            expect(resp.body).to.have.property("eventId");
            pastGroupEventId = resp.body.eventId;

            cy.makePrivateAdminAPICall(
                "POST",
                `/api/events/${pastGroupEventId}/time`,
                { startTime: pastStart, endTime: pastEnd },
                200,
            );

            // Check in exactly the first roster member; the rest remain absent
            cy.makePrivateAdminAPICall(
                "GET",
                `/api/events/${pastGroupEventId}/roster`,
                null,
                200,
            ).then((rosterResp) => {
                if (rosterResp.body.members.length > 0) {
                    cy.makePrivateAdminAPICall(
                        "POST",
                        `/api/events/${pastGroupEventId}/checkin`,
                        { personId: rosterResp.body.members[0].personId },
                        200,
                    );
                }
            });
        });

        // Event with no linked group, also pushed to the past
        cy.makePrivateAdminAPICall(
            "POST",
            "/api/events/quick-create",
            { eventTypeId: 1 },
            200,
        ).then((resp) => {
            expect(resp.body).to.have.property("eventId");
            pastNoGroupEventId = resp.body.eventId;

            cy.makePrivateAdminAPICall(
                "POST",
                `/api/events/${pastNoGroupEventId}/time`,
                { startTime: pastStart, endTime: pastEnd },
                200,
            );
        });
    });

    beforeEach(() => cy.setupAdminSession());

    it("Shows the Did Not Attend card after a group-linked event ends", () => {
        cy.visit(`event/view/${pastGroupEventId}`);
        cy.contains("h3", "Did Not Attend").should("be.visible");
    });

    it("Did Not Attend card has Name, Email and Phone columns", () => {
        cy.visit(`event/view/${pastGroupEventId}`);

        cy.contains("h3", "Did Not Attend")
            .closest(".card")
            .within(() => {
                cy.contains("th", "Name").should("exist");
                cy.contains("th", "Email").should("exist");
                cy.contains("th", "Phone").should("exist");
            });
    });

    it("Non-attendee count in badge matches roster not_checked_in count", () => {
        cy.makePrivateAdminAPICall(
            "GET",
            `/api/events/${pastGroupEventId}/roster`,
            null,
            200,
        ).then((rosterResp) => {
            const absentCount = rosterResp.body.members.filter(
                (m) => m.status === "not_checked_in",
            ).length;

            cy.visit(`event/view/${pastGroupEventId}`);

            cy.contains("h3", "Did Not Attend")
                .closest(".card")
                .within(() => {
                    cy.get("tbody tr").should("have.length", absentCount);
                });
        });
    });

    it("Checked-in member appears in Attendance and not in Did Not Attend", () => {
        cy.makePrivateAdminAPICall(
            "GET",
            `/api/events/${pastGroupEventId}/roster`,
            null,
            200,
        ).then((rosterResp) => {
            const checkedIn = rosterResp.body.members.find(
                (m) => m.status === "checked_in",
            );
            if (!checkedIn) return; // nothing to assert if roster has no check-ins

            const fullName = `${checkedIn.firstName} ${checkedIn.lastName}`;

            cy.visit(`event/view/${pastGroupEventId}`);

            cy.contains("h3", "Attendance")
                .closest(".card")
                .contains(fullName);

            cy.contains("h3", "Did Not Attend")
                .closest(".card")
                .should("not.contain.text", fullName);
        });
    });

    it("Does NOT show Did Not Attend when the event has no linked groups", () => {
        cy.visit(`event/view/${pastNoGroupEventId}`);
        cy.contains("h3", "Did Not Attend").should("not.exist");
    });

    it("Check-in button is hidden for past events", () => {
        cy.visit(`event/view/${pastGroupEventId}`);
        cy.contains("a", "Check-in").should("not.exist");
    });

    it("Print button appears on the Attendance card for past group events", () => {
        cy.visit(`event/view/${pastGroupEventId}`);

        cy.contains("h3", "Attendance")
            .closest(".card-header")
            .contains("button", "Print")
            .should("be.visible");
    });

    // Run last — calls checkin-all which changes state for all subsequent tests
    it("Shows success state when all group members have checked in", () => {
        cy.makePrivateAdminAPICall(
            "POST",
            `/api/events/${pastGroupEventId}/checkin-all`,
            null,
            200,
        );

        cy.visit(`event/view/${pastGroupEventId}`);

        cy.contains("h3", "Did Not Attend").should("be.visible");
        cy.contains("Everyone from linked groups checked in!").should("be.visible");
    });
});
