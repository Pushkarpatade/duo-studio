// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

error NotCreator();
error GoalNotMet();
error AlreadyWithdrawn();
error DeadlinePassed();
error DeadlineNotPassed();
error ContributionZero();
error NoContribution();

contract CrowdFund {
    struct Campaign {
        address creator;
        string title;
        string description;
        uint256 goal;
        uint256 deadline; // unix time
        uint256 totalContributed;
        bool withdrawn;
    }

    uint256 public nextCampaignId;
    mapping(uint256 => Campaign) public campaigns;
    mapping(uint256 => mapping(address => uint256)) public contributions;

    event CampaignCreated(
        uint256 indexed campaignId,
        address indexed creator,
        string title,
        uint256 goal,
        uint256 deadline
    );

    event Contributed(
        uint256 indexed campaignId,
        address indexed contributor,
        uint256 amount
    );

    event Refunded(
        uint256 indexed campaignId,
        address indexed contributor,
        uint256 amount
    );

    event Withdrawn(
        uint256 indexed campaignId,
        address indexed creator,
        uint256 amount
    );

    function createCampaign(
        string memory title,
        string memory description,
        uint256 goal,
        uint256 durationSeconds
    ) external returns (uint256 campaignId) {
        require(goal > 0, "Goal must be > 0");
        require(durationSeconds >= 1 hours, "Duration too short");

        campaignId = nextCampaignId++;
        Campaign storage c = campaigns[campaignId];
        c.creator = msg.sender;
        c.title = title;
        c.description = description;
        c.goal = goal;
        c.deadline = block.timestamp + durationSeconds;

        emit CampaignCreated(campaignId, msg.sender, title, goal, c.deadline);
    }

    function contribute(uint256 campaignId) external payable {
        Campaign storage c = campaigns[campaignId];
        if (block.timestamp > c.deadline) revert DeadlinePassed();
        if (msg.value == 0) revert ContributionZero();
        if (c.creator == address(0)) revert("Campaign does not exist");

        contributions[campaignId][msg.sender] += msg.value;
        c.totalContributed += msg.value;

        emit Contributed(campaignId, msg.sender, msg.value);
    }

    function refund(uint256 campaignId) external {
        Campaign storage c = campaigns[campaignId];
        if (block.timestamp <= c.deadline) revert DeadlineNotPassed();
        if (c.totalContributed >= c.goal) revert GoalNotMet();
        uint256 contributed = contributions[campaignId][msg.sender];
        if (contributed == 0) revert NoContribution();
        contributions[campaignId][msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: contributed}("");
        require(ok, "Refund failed");
        emit Refunded(campaignId, msg.sender, contributed);
    }

    function withdraw(uint256 campaignId) external {
        Campaign storage c = campaigns[campaignId];
        if (msg.sender != c.creator) revert NotCreator();
        if (block.timestamp <= c.deadline) revert DeadlineNotPassed();
        if (c.totalContributed < c.goal) revert GoalNotMet();
        if (c.withdrawn) revert AlreadyWithdrawn();

        c.withdrawn = true;
        uint256 amount = c.totalContributed;
        (bool ok, ) = c.creator.call{value: amount}("");
        require(ok, "Withdraw failed");
        emit Withdrawn(campaignId, c.creator, amount);
    }

    function getCampaign(uint256 campaignId)
        external
        view
        returns (Campaign memory)
    {
        return campaigns[campaignId];
    }
}