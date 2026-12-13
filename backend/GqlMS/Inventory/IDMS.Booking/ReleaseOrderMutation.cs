using AutoMapper;
using CommonUtil.Core.Service;
using HotChocolate;
using HotChocolate.Subscriptions;
using HotChocolate.Types;
using IDMS.Booking.GqlTypes.LocaModel;
using IDMS.Inventory.GqlTypes;
using IDMS.Inventory.GqlTypes.LocalModel;
using IDMS.Models;
using IDMS.Models.Inventory;
using IDMS.Models.Inventory.InGate.GqlTypes.DB;
using IDMS.Models.Shared;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System;
using System.Diagnostics.Metrics;

namespace IDMS.Booking.GqlTypes
{
    [ExtendObjectType(typeof(InventoryMutation))]
    public class ReleaseOrderMutation
    {
        private readonly ILogger<ReleaseOrderMutation> _logger;

        public ReleaseOrderMutation(ILogger<ReleaseOrderMutation> logger)
        {
            _logger = logger;
        }

        public async Task<int> AddReleaseOrder(ReleaseOrderRequest releaseOrder, List<ReleaseOrderSOTRequest> ro_SotList, [Service] IHttpContextAccessor httpContextAccessor,
            ApplicationInventoryDBContext context, [Service] ITopicEventSender topicEventSender, [Service] IConfiguration config)
        {
            try
            {
                var user = GqlUtils.IsAuthorize(config, httpContextAccessor);
                long currentDateTime = DateTime.Now.ToEpochTime();

                var newRO = new release_order();
                newRO.guid = Util.GenerateGUID();
                newRO.create_by = user;
                newRO.create_dt = currentDateTime;
                newRO.update_by = user;
                newRO.update_dt = currentDateTime;

                newRO.ro_no = releaseOrder.ro_no;
                newRO.ro_notes = releaseOrder.ro_notes;
                newRO.haulier = releaseOrder.haulier;
                newRO.remarks = releaseOrder.remarks;
                newRO.status_cv = ROStatus.PENDING;
                newRO.customer_company_guid = releaseOrder.customer_company_guid;
                newRO.ro_generated = true;
                newRO.release_dt = releaseOrder.release_dt;

                IList<release_order_sot> newROSotList = new List<release_order_sot>();
                //string[] sotGuids = ro_sots.Select(s => s.sot_guid).ToArray();
                //List<storing_order_tank> sotLists = context.storing_order_tank.Where(s => sotGuids.Contains(s.guid) && (s.delete_dt == null || s.delete_dt == 0)).ToList();

                foreach (var roSOT in ro_SotList)
                {
                    if (roSOT.storing_order_tank == null)
                    {
                        _logger.LogWarning("AddReleaseOrder failed: storing_order_tank is compulsory");
                        throw new GraphQLException(new Error($"storing_order_tank is compulsory field", "ERROR"));
                    }

                    var newROSOT = new release_order_sot();
                    newROSOT.guid = Util.GenerateGUID();
                    newROSOT.create_by = user;
                    newROSOT.create_dt = currentDateTime;
                    newROSOT.update_by = user;
                    newROSOT.update_dt = currentDateTime;

                    newROSOT.sot_guid = roSOT.sot_guid;
                    newROSOT.ro_guid = newRO.guid;
                    newROSOT.status_cv = SOTankStatus.WAITING;
                    newROSotList.Add(newROSOT);

                    storing_order_tank sot = new() { guid = roSOT.storing_order_tank.guid };
                    context.Attach(sot);

                    sot.release_job_no = roSOT.storing_order_tank.release_job_no;
                    sot.tank_status_cv = TankMovementStatus.RO;
                    sot.update_by = user;
                    sot.update_dt = currentDateTime;

                    _logger.LogDebug("Prepared release_order_sot guid={RosotGuid} sot_guid={SotGuid} and updated sot release_job_no", newROSOT.guid, newROSOT.sot_guid);
                }
                context.release_order.Add(newRO);
                context.release_order_sot.AddRange(newROSotList);
                var res = await context.SaveChangesAsync();

                //TODO
                //await topicEventSender.SendAsync(nameof(Subscription.CourseCreated), course);
                return res;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in AddReleaseOrder ro_no={RoNo}", releaseOrder?.ro_no);
                throw new GraphQLException(new Error($"{ex.Message}", "ERROR"));
            }
        }

        public async Task<int> UpdateReleaseOrder(ReleaseOrderRequest releaseOrder, List<ReleaseOrderSOTRequest> ro_SotList, [Service] IHttpContextAccessor httpContextAccessor,
            ApplicationInventoryDBContext context, [Service] ITopicEventSender topicEventSender, [Service] IConfiguration config)
        {
            try
            {
                bool isSendNotification = false;
                bool isSOTChanges = false;
                var user = GqlUtils.IsAuthorize(config, httpContextAccessor);
                _logger.LogInformation("User {User} updating ReleaseOrder guid={RoGuid}", user, releaseOrder?.guid);
                var res = 0;
                long currentDateTime = DateTime.Now.ToEpochTime();

                if (string.IsNullOrEmpty(releaseOrder.guid))
                {
                    _logger.LogWarning("UpdateReleaseOrder failed: release_order.guid is required");
                    throw new GraphQLException(new Error($"release_order_guid is compulsory field", "ERROR"));
                }

                List<string>? rollbackSOTGuids = new List<string>();
                IList<release_order_sot> newRoSotList = new List<release_order_sot>();
                foreach (var roSOT in ro_SotList)
                {
                    if (string.IsNullOrEmpty(roSOT?.action))
                        continue;

                    //storing_order_tank sot = new() { guid = roSOT.storing_order_tank.guid };
                    
                    ////Start add the entity into EF for tracking
                    //context.storing_order_tank.Attach(sot);


                    storing_order_tank? sot = await context.storing_order_tank.FindAsync(roSOT.sot_guid);
                    if(sot == null)
                    {
                        _logger.LogWarning("UpdateReleaseOrder failed: storing_order_tank not found for guid {Guid}", roSOT.sot_guid);
                        throw new GraphQLException(new Error($"Storing order tank not found for guid {roSOT.sot_guid}", "ERROR"));
                    }

                    if (SOTankAction.NEW.EqualsIgnore(roSOT?.action))
                    {
                        //For Insert, create a new RO_SOT record
                        var newROSOT = new release_order_sot();
                        newROSOT.guid = Util.GenerateGUID();
                        newROSOT.create_by = user;
                        newROSOT.create_dt = currentDateTime;
                        newROSOT.update_by = user;
                        newROSOT.update_dt = currentDateTime;

                        newROSOT.sot_guid = roSOT.storing_order_tank.guid;
                        newROSOT.ro_guid = releaseOrder.guid;
                        newROSOT.status_cv = SOTankStatus.WAITING; //ROStatus.PENDING;
                        newRoSotList.Add(newROSOT);

                        //Update the SOT detail
                        sot.release_job_no = roSOT.storing_order_tank.release_job_no;
                        sot.tank_status_cv = TankMovementStatus.RO;
                        sot.update_by = user;
                        sot.update_dt = currentDateTime;

                        isSendNotification = true;
                        isSOTChanges = true;

                        _logger.LogInformation("Added new release_order_sot guid={RosotGuid} for roGuid={RoGuid}", newROSOT.guid, releaseOrder.guid);
                        continue;
                    }

                    if (SOTankAction.EDIT.EqualsIgnore(roSOT?.action))
                    {
                        var extROSot = new release_order_sot() { guid = roSOT.guid };
                        context.release_order_sot.Attach(extROSot);
                        extROSot.update_by = user;
                        extROSot.update_dt = currentDateTime;
                        extROSot.status_cv = roSOT.status_cv;
                        extROSot.remarks = roSOT.remarks;

                        sot.release_job_no = roSOT.storing_order_tank.release_job_no;
                        sot.update_by = user;
                        sot.update_dt = currentDateTime;
                        isSOTChanges = true;

                        _logger.LogInformation("Edited release_order_sot guid={RosotGuid} status={Status}", roSOT.guid, roSOT.status_cv);
                        continue;
                    }

                    if (SOTankAction.CANCEL.EqualsIgnore(roSOT?.action))
                    {
                        var extROSot = new release_order_sot() { guid = roSOT.guid };
                        context.release_order_sot.Attach(extROSot);
                        extROSot.status_cv = ROStatus.CANCELED;
                        extROSot.remarks = roSOT.remarks;
                        extROSot.update_by = user;
                        extROSot.update_dt = currentDateTime;

                        sot.tank_status_cv = TankMovementStatus.STORAGE;
                        sot.update_by = user;
                        sot.update_dt = currentDateTime;

                        isSendNotification = true;
                        isSOTChanges = true;

                        _logger.LogInformation("Canceled release_order_sot guid={RosotGuid} and reset SOT tank_status to STORAGE", roSOT.guid);
                        continue;
                    }

                    if (SOTankAction.ROLLBACK.EqualsIgnore(roSOT?.action))
                    {
                        var valid_status_cv = new List<string>{"RO_GENERATED","OUT_GATE","OUT_SURVEY", "STORAGE" };

                        //If rollback condition eligible
                        if ((roSOT.status_cv == SOTankStatus.CANCELED || roSOT.status_cv == SOTankStatus.ACCEPTED) && (valid_status_cv.Contains(sot.tank_status_cv ?? "")))
                        {
                            var extROSot = new release_order_sot() { guid = roSOT.guid };
                            context.release_order_sot.Attach(extROSot);
                            extROSot.status_cv = SOTankStatus.WAITING;
                            extROSot.remarks = roSOT.remarks;
                            extROSot.update_by = user;
                            extROSot.update_dt = currentDateTime;

                            sot.tank_status_cv = TankMovementStatus.RO;
                            sot.update_by = user;
                            sot.update_dt = currentDateTime;

                            isSendNotification = true;
                            isSOTChanges = true;
                            rollbackSOTGuids.Add(sot.guid);
                            continue;
                        }
                        else
                        {
                            _logger.LogWarning($"Rollback check failed for tank_no = {sot.tank_no} roSOTGuid={roSOT.guid}");
                            throw new GraphQLException(new Error("Tank rollback condition failed", "Error"));
                        }
                    }   
                }

                //TODO
                context.release_order_sot.AddRange(newRoSotList);
                //await topicEventSender.SendAsync(nameof(Subscription.CourseCreated), course);
                res = await context.SaveChangesAsync();

                //Update Release Order details here
                release_order existingRO = new release_order() { guid = releaseOrder.guid };
                context.release_order.Attach(existingRO);
                existingRO.update_by = user;
                existingRO.update_dt = currentDateTime;
                existingRO.ro_notes = releaseOrder.ro_notes;
                existingRO.haulier = releaseOrder.haulier;
                existingRO.remarks = releaseOrder.remarks;
                existingRO.release_dt = releaseOrder.release_dt;

                //This function will check and update the RO status
                //only do when there is SOT changes
                if (isSOTChanges)
                {
                    var unCancelTanks = await context.release_order_sot.Where(r => r.ro_guid == releaseOrder.guid & r.status_cv != ROStatus.CANCELED
                                                              & (r.delete_dt == null || r.delete_dt == 0)).ToListAsync();
                    string finalStatus = "";
                    if (unCancelTanks != null && unCancelTanks.Any())
                    {
                        int tnkAlreadyAcceptedCount = unCancelTanks.Count(t => SOTankStatus.ACCEPTED.EqualsIgnore(t.status_cv));

                        if (tnkAlreadyAcceptedCount == 0)
                            finalStatus = ROStatus.PENDING;
                        else if (tnkAlreadyAcceptedCount == unCancelTanks.Count)
                            finalStatus = ROStatus.COMPLETED;
                        else
                            finalStatus = ROStatus.PROCESSING;
                    }
                    else
                        // All tanks have been cancelled
                        finalStatus = ROStatus.CANCELED;
                    existingRO.status_cv = finalStatus;
                }

                res = res + await context.SaveChangesAsync();

                if (rollbackSOTGuids.Any())
                    await VoidOutGateEIR(rollbackSOTGuids, user, currentDateTime, context);

                return res;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in UpdateReleaseOrder roGuid={RoGuid}", releaseOrder?.guid);
                throw new GraphQLException(new Error($"{ex.Message}", "ERROR"));
            }
        }

        public async Task<int> CancelReleaseOrder(List<ReleaseOrderRequest> releaseOrderList, [Service] IHttpContextAccessor httpContextAccessor,
            ApplicationInventoryDBContext context, [Service] ITopicEventSender topicEventSender, [Service] IConfiguration config)
        {
            try
            {
                bool isSendNotification = false;
                var user = GqlUtils.IsAuthorize(config, httpContextAccessor);
                _logger.LogInformation("User {User} cancelling release orders count={Count}", user, releaseOrderList?.Count ?? 0);
                var res = 0;
                long currentDateTime = DateTime.Now.ToEpochTime();

                string[] roGuids = releaseOrderList.Select(r => r.guid).ToArray();
                List<release_order_sot> extROSotList = context.release_order_sot.Where(s => roGuids.Contains(s.ro_guid)).ToList();
                foreach (var roSOT in extROSotList)
                {
                    roSOT.update_by = user;
                    roSOT.update_dt = currentDateTime;
                    roSOT.status_cv = ROStatus.CANCELED;
                    roSOT.remarks = releaseOrderList.Find(r => r.guid == roSOT.ro_guid)?.remarks;

                    storing_order_tank sot = new() { guid = roSOT.sot_guid };
                    //Start add the entity into EF for tracking
                    context.Attach(sot);
                    sot.update_by = user;
                    sot.update_dt = currentDateTime;
                    sot.tank_status_cv = TankMovementStatus.STORAGE;
                    //sotLists.Add(sot);
                }
                //context.AttachRange(sotLists);

                foreach(var item in releaseOrderList)
                {
                    release_order ro = new release_order() { guid = item.guid };
                    context.Attach(ro);
                    ro.update_by = user;
                    ro.update_dt = currentDateTime;
                    ro.status_cv = ROStatus.CANCELED;
                    ro.remarks = item.remarks;
                }
                //context.AttachRange(roList);
        
                //TODO
                //await topicEventSender.SendAsync(nameof(Subscription.CourseCreated), course);
                res = await context.SaveChangesAsync();
                return res;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in CancelReleaseOrder");
                throw new GraphQLException(new Error($"{ex.Message}", "ERROR"));
            }
        }


        private async Task VoidOutGateEIR(List<string>? sotGuids, string user, long currentDateTime, ApplicationInventoryDBContext context)
        {
            var OutGate = context.out_gate.Where(i => sotGuids.Contains(i.so_tank_guid) && (i.delete_dt == null || i.delete_dt == 0));
            foreach (var og in OutGate)
            {
                og.update_dt = currentDateTime;
                og.update_by = user;
                og.delete_dt = currentDateTime;
            }
            //await context.SaveChangesAsync();
        }
    }
}
